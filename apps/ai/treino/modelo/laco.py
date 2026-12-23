"""O laço do treino. Recebe prontos o modelo, o otimizador e o ritmo: não sabe de arquivo nem de linha de comando."""

import gc
import math
import time
from dataclasses import dataclass

import torch

from conversas import batches_of
from memoria import LowMemory

# O que se espera antes de repetir: outro programa pode estar para soltar memória.
SECONDS_BEFORE_RETRY = 30
OUT_OF_MEMORY = (LowMemory, torch.cuda.OutOfMemoryError)


class Paused(Exception):
    """Pediram para pausar."""


def learning_rate_share(step, total_steps):
    """Sobe nos primeiros 5% dos passos e depois desce suavemente até zero."""
    warmup_steps = max(1, total_steps // 20)
    if step < warmup_steps:
        return (step + 1) / warmup_steps
    progress = (step - warmup_steps) / max(1, total_steps - warmup_steps)
    return 0.5 * (1 + math.cos(math.pi * progress))


def validation_loss(model, examples, size, pad_id):
    model.eval()
    with torch.no_grad():
        losses = [
            model(**batch, use_cache=False).loss.item()
            for batch in batches_of(examples, size, pad_id)
        ]
    model.train()
    return sum(losses) / len(losses)


@dataclass
class Plan:
    """Quantos passos, e de que tamanho. Um passo é um ajuste do modelo, com lote x acumula frases."""

    batch_size: int
    accumulation: int
    steps_per_epoch: int
    total_steps: int
    is_rehearsal: bool
    # Ajustes entre um ponto de salvamento e o outro.
    save_every: int

    @property
    def phrases_per_step(self):
        return self.batch_size * self.accumulation


class Trainer:
    """`checkpoint(step)` guarda onde o treino está; `should_pause()` diz se é para parar."""

    def __init__(
        self,
        model,
        optimizer,
        schedule,
        learnable,
        pad_id,
        plan,
        save,
        check_memory,
        checkpoint,
        should_pause,
        shuffle,
    ):
        self.model = model
        self.optimizer = optimizer
        self.schedule = schedule
        self.learnable = learnable
        self.pad_id = pad_id
        self.plan = plan
        self.save = save
        self.check_memory = check_memory
        self.checkpoint = checkpoint
        self.should_pause = should_pause
        self.shuffle = shuffle
        # Ajustes feitos; um salvamento começa daqui.
        self.step = 0

    def try_largest(self, training):
        """Faz a conta do maior lote, sem ajustar nada: se não couber na placa, falha já no começo."""
        largest = sorted(training, key=lambda example: len(example[0]))[-self.plan.batch_size :]
        self._with_second_chance(lambda: self._run_without_adjusting(largest))
        print(f"maior caso: {torch.cuda.max_memory_reserved() / 1e9:.1f} GB na placa", flush=True)
        torch.cuda.empty_cache()

    def _run_without_adjusting(self, largest):
        # O sorteio volta a ser o de antes: a conferência não muda o treino.
        with torch.random.fork_rng():
            for batch in batches_of(largest, self.plan.batch_size, self.pad_id):
                self.model(**batch, use_cache=False).loss.backward()
        self.optimizer.zero_grad()
        self.check_memory()

    def _with_second_chance(self, action):
        """Se faltar memória, limpa e tenta mais uma vez. A segunda falha sobe para quem chamou."""
        try:
            return action()
        except OUT_OF_MEMORY as error:
            reason = str(error)
        # Fora do `except`: enquanto o erro existe, ele segura os tensores da tentativa.
        print(f"faltou memória ({reason}); limpando e tentando de novo", flush=True)
        self.optimizer.zero_grad()
        gc.collect()
        torch.cuda.empty_cache()
        time.sleep(SECONDS_BEFORE_RETRY)
        return action()

    def run(self, training, validation, first_step=0):
        """Treina até o total de passos. Embaralha `training` a cada volta.

        Com `first_step`, refaz os sorteios das voltas já feitas e pula os ajustes que o salvamento já tem.
        """
        plan = self.plan
        started_at = time.time()
        step = 0
        self.step = first_step
        while step < plan.total_steps:
            self.shuffle(training)
            end = plan.steps_per_epoch * plan.phrases_per_step
            for first in range(0, end, plan.phrases_per_step):
                step += 1
                if step > first_step:
                    group = training[first : first + plan.phrases_per_step]
                    step_loss = self._with_second_chance(lambda: self._adjust(group))
                    self.step = step
                    self._with_second_chance(self.check_memory)
                    self._report(step, step_loss, started_at, step - first_step)
                    self._check_round(step, validation)
                    self._keep(step)
                if step == plan.total_steps:
                    break
        return (time.time() - started_at) / 60

    def _keep(self, step):
        """Salva de tempos em tempos e atende o pedido de pausa."""
        plan = self.plan
        if step == plan.total_steps:
            return
        pausing = self.should_pause()
        if not plan.is_rehearsal and (pausing or step % plan.save_every == 0):
            self.checkpoint(step)
            print(f"salvo no passo {step}", flush=True)
        if pausing:
            raise Paused(f"treino pausado no passo {step}")

    def _adjust(self, group):
        step_loss = 0.0
        for batch in batches_of(group, self.plan.batch_size, self.pad_id):
            loss = self.model(**batch, use_cache=False).loss / self.plan.accumulation
            loss.backward()
            step_loss += loss.item()
        torch.nn.utils.clip_grad_norm_(self.learnable, 1.0)
        self.optimizer.step()
        self.schedule.step()
        self.optimizer.zero_grad()
        torch.cuda.empty_cache()
        return step_loss

    def _report(self, step, step_loss, started_at, steps_now):
        plan = self.plan
        if step % 25 == 0 or step == plan.total_steps or (plan.is_rehearsal and step % 2 == 0):
            elapsed = time.time() - started_at
            memory = torch.cuda.max_memory_reserved() / 1e9
            print(
                f"passo {step}/{plan.total_steps} erro {step_loss:.4f} "
                f"{elapsed / steps_now:.2f} s/passo memoria {memory:.1f} GB",
                flush=True,
            )

    def _check_round(self, step, validation):
        plan = self.plan
        finished_round = step % plan.steps_per_epoch == 0 or step == plan.total_steps
        if finished_round and not plan.is_rehearsal:
            # Salva a cada volta, antes de validar: faltar memória na validação não perde a volta.
            self.save()
            self._validate(step, validation)

    def _validate(self, step, validation):
        """A validação só informa: se ela não couber, o treino segue."""
        try:
            checked = validation_loss(self.model, validation, self.plan.batch_size, self.pad_id)
        except torch.cuda.OutOfMemoryError:
            self.model.train()
            print(f"validacao no passo {step} pulada: não coube na placa", flush=True)
        else:
            print(f"validacao no passo {step}: erro {checked:.4f}", flush=True)
