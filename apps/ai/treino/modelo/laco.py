"""O laço do treino. Recebe prontos o modelo, o otimizador e o ritmo: não sabe de arquivo nem de linha de comando."""

import math
import random
import time
from dataclasses import dataclass

import torch

from conversas import batches_of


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

    @property
    def phrases_per_step(self):
        return self.batch_size * self.accumulation


class Trainer:
    def __init__(self, model, optimizer, schedule, learnable, pad_id, plan, save, check_memory):
        self.model = model
        self.optimizer = optimizer
        self.schedule = schedule
        self.learnable = learnable
        self.pad_id = pad_id
        self.plan = plan
        self.save = save
        self.check_memory = check_memory

    def try_largest(self, training):
        """Faz a conta do maior lote, sem ajustar nada: se não couber na placa, falha já no começo."""
        largest = sorted(training, key=lambda example: len(example[0]))[-self.plan.batch_size :]
        for batch in batches_of(largest, self.plan.batch_size, self.pad_id):
            self.model(**batch, use_cache=False).loss.backward()
        self.optimizer.zero_grad()
        self.check_memory()
        print(f"maior caso: {torch.cuda.max_memory_reserved() / 1e9:.1f} GB na placa", flush=True)
        torch.cuda.empty_cache()

    def run(self, training, validation):
        """Treina até o total de passos. Embaralha `training` a cada volta."""
        plan = self.plan
        started_at = time.time()
        step = 0
        while step < plan.total_steps:
            random.shuffle(training)
            end = plan.steps_per_epoch * plan.phrases_per_step
            for first in range(0, end, plan.phrases_per_step):
                step_loss = self._adjust(training[first : first + plan.phrases_per_step])
                step += 1
                self.check_memory()
                self._report(step, step_loss, started_at)
                self._check_round(step, validation)
                if step == plan.total_steps:
                    break
        return (time.time() - started_at) / 60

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

    def _report(self, step, step_loss, started_at):
        plan = self.plan
        if step % 25 == 0 or step == plan.total_steps or (plan.is_rehearsal and step % 2 == 0):
            elapsed = time.time() - started_at
            memory = torch.cuda.max_memory_reserved() / 1e9
            print(
                f"passo {step}/{plan.total_steps} erro {step_loss:.4f} "
                f"{elapsed / step:.2f} s/passo memoria {memory:.1f} GB",
                flush=True,
            )

    def _check_round(self, step, validation):
        plan = self.plan
        finished_round = step % plan.steps_per_epoch == 0 or step == plan.total_steps
        if finished_round and not plan.is_rehearsal:
            checked = validation_loss(self.model, validation, plan.batch_size, self.pad_id)
            print(f"validacao no passo {step}: erro {checked:.4f}", flush=True)
            # Salva a cada volta: uma interrupção não perde o treino inteiro.
            self.save()
