"""Treino leve (LoRA): o modelo fica como veio e só pequenas peças novas aprendem.

Uso, com o Python do ambiente de treino:
  python treinar.py --modelo D:/ia/prumo-treino/modelo --dados D:/ia/prumo-treino/dados \
      --saida D:/ia/prumo-treino/saida/gastos-1
  --passos 10   só um ensaio, para medir velocidade e memória
  --folga-vram 0.5 GB da placa que ficam livres; o treino não pede mais que o resto, para não ir à RAM
  --teto-vram 7.2  máximo de GB da placa para o treino; vale o menor entre isso e o livre menos a folga
  --ram-livre 4    para o treino se a RAM livre do PC ficar abaixo disso, em GB
  --salvar-a-cada 200   ajustes entre um ponto de salvamento (em SAIDA-checkpoint) e o outro
  --retomar        continua do último salvamento, com os mesmos dados e opções
  --pausa ARQUIVO  se esse arquivo aparecer, salva e para (padrão: SAIDA.pausar)
  --continuar PASTA   parte das peças já treinadas (de uma volta anterior) em vez de peças novas
"""

import argparse
import os
import random
from pathlib import Path

# Antes de carregar o torch: blocos de memória que crescem em vez de ficarem presos a um tamanho.
# Sem isso, exemplos de tamanhos diferentes enchem a placa e o Windows passa a usar a RAM (muito mais lento).
os.environ.setdefault("PYTORCH_ALLOC_CONF", "expandable_segments:True")

import torch
from peft import LoraConfig, PeftModel, get_peft_model

from checkpoint import Checkpoint
from comum import TEXT_LAYERS, load_model, load_tokenizer
from conversas import load_examples
from laco import OUT_OF_MEMORY, Paused, Plan, Trainer, learning_rate_share
from memoria import limit_vram, ram_guard

def parse_arguments():
    parser = argparse.ArgumentParser()
    parser.add_argument("--modelo", required=True)
    parser.add_argument("--dados", required=True)
    parser.add_argument("--saida", required=True)
    parser.add_argument("--epocas", type=int, default=3)
    parser.add_argument("--lote", type=int, default=2)
    parser.add_argument("--acumula", type=int, default=4, help="lotes por ajuste do modelo")
    parser.add_argument("--passos", type=int, default=0)
    parser.add_argument("--taxa", type=float, default=2e-4)
    parser.add_argument("--semente", type=int, default=1)
    parser.add_argument("--folga-vram", type=float, default=0.5, help="GB livres na placa")
    parser.add_argument("--teto-vram", type=float, default=7.2, help="máximo de GB da placa para o treino")
    parser.add_argument("--ram-livre", type=float, default=4.0, help="GB de RAM que ficam livres")
    parser.add_argument("--salvar-a-cada", type=int, default=200)
    parser.add_argument("--retomar", action="store_true")
    parser.add_argument("--pausa", default="", help="arquivo que pede a pausa")
    parser.add_argument("--continuar", default="", help="pasta com peças já treinadas")
    return parser.parse_args()


def model_to_train(model_folder, previous_adapter):
    """O modelo original com as peças que aprendem: novas, ou as de uma volta anterior."""
    lora = LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, target_modules=TEXT_LAYERS)
    base_model = load_model(model_folder)
    # Gasta menos memória: recalcula as contas de cada camada em vez de guardá-las.
    base_model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
    base_model.enable_input_require_grads()
    if previous_adapter:
        return PeftModel.from_pretrained(base_model, previous_adapter, is_trainable=True)
    return get_peft_model(base_model, lora)


def plan_for(arguments, phrase_count):
    steps_per_epoch = phrase_count // (arguments.lote * arguments.acumula)
    return Plan(
        batch_size=arguments.lote,
        accumulation=arguments.acumula,
        steps_per_epoch=steps_per_epoch,
        total_steps=arguments.passos or steps_per_epoch * arguments.epocas,
        is_rehearsal=bool(arguments.passos),
        save_every=arguments.salvar_a_cada,
    )


# Código de saída que o painel lê como "pausado".
PAUSED_EXIT = 3


def checkpoint_for(arguments, plan, phrase_count):
    """O salvamento deste treino, com o que precisa ser igual para continuá-lo."""
    same = {
        "frases": phrase_count,
        "lote": plan.batch_size,
        "acumula": plan.accumulation,
        "passos": plan.total_steps,
        "taxa": arguments.taxa,
        "semente": arguments.semente,
    }
    return Checkpoint(f"{arguments.saida}-checkpoint", same)


def train_within_limits(trainer, training, validation, first_step, pause_file):
    """Treina. Se pedirem pausa, ou faltar memória mesmo depois de limpar, guarda onde está e pausa."""
    started = False
    try:
        trainer.try_largest(training)
        started = True
        return trainer.run(training, validation, first_step)
    except Paused as pause:
        print(pause)
        pause_file.unlink(missing_ok=True)  # pedido atendido
    except OUT_OF_MEMORY as reason:
        # Sem nada treinado (nem salvo de antes), não há o que pausar.
        if trainer.plan.is_rehearsal or not (started or first_step):
            raise SystemExit(f"não coube na memória: {reason}")
        if started:
            trainer.checkpoint(trainer.step)
        step = trainer.step if started else first_step
        print(f"treino pausado no passo {step} por falta de memória: {reason}")
        print("nada se perdeu: libere memória e continue (--retomar, ou Continuar no painel)")
    raise SystemExit(PAUSED_EXIT)


def main():
    arguments = parse_arguments()
    torch.manual_seed(arguments.semente)

    limit = limit_vram(arguments.folga_vram, arguments.teto_vram)
    print(f"placa: o treino pode usar até {limit:.1f} GB")
    check_memory = ram_guard(arguments.ram_livre)
    tokenizer = load_tokenizer(arguments.modelo)
    training = load_examples(tokenizer, Path(arguments.dados) / "treino.jsonl")
    validation = load_examples(tokenizer, Path(arguments.dados) / "validacao.jsonl")

    plan = plan_for(arguments, len(training))
    checkpoint = checkpoint_for(arguments, plan, len(training))
    saved = checkpoint.found()
    if arguments.retomar and not saved:
        raise SystemExit(f"Não há salvamento em {checkpoint.folder}.")
    model = model_to_train(arguments.modelo, saved if arguments.retomar else arguments.continuar)
    model.print_trainable_parameters()
    model.train()
    learnable = [parameter for parameter in model.parameters() if parameter.requires_grad]
    optimizer = torch.optim.AdamW(learnable, lr=arguments.taxa, weight_decay=0.01)
    schedule = torch.optim.lr_scheduler.LambdaLR(
        optimizer, lambda step: learning_rate_share(step, plan.total_steps)
    )

    first_step = checkpoint.restore(optimizer, schedule) if arguments.retomar else 0
    if first_step:
        print(f"continuando do passo {first_step}")
    pause_file = Path(arguments.pausa or f"{arguments.saida}.pausar")

    longest = max(len(ids) for ids, _ in training)
    print(f"{len(training)} frases, {plan.total_steps} passos, maior conversa: {longest} tokens")
    trainer = Trainer(
        model,
        optimizer,
        schedule,
        learnable,
        tokenizer.pad_token_id,
        plan,
        save=lambda: model.save_pretrained(arguments.saida),
        check_memory=check_memory,
        checkpoint=lambda step: checkpoint.save(model, optimizer, schedule, step),
        should_pause=pause_file.exists,
        shuffle=random.Random(arguments.semente).shuffle,
    )
    minutes = train_within_limits(trainer, training, validation, first_step, pause_file)
    if not plan.is_rehearsal:
        checkpoint.discard()

    print(f"treino terminado em {minutes:.1f} min")
    if not arguments.passos:
        print(f"peças treinadas salvas em {arguments.saida}")


if __name__ == "__main__":
    main()
