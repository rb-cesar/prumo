"""Treino leve (LoRA): o modelo fica como veio e só pequenas peças novas aprendem.

Uso, com o Python do ambiente de treino:
  python treinar.py --modelo D:/ia/prumo-treino/modelo --dados D:/ia/prumo-treino/dados \
      --saida D:/ia/prumo-treino/saida/gastos-1
  --passos 10   só um ensaio, para medir velocidade e memória
  --folga-vram 1   GB da placa que ficam livres; o que não couber no resto vira erro, sem ir para a RAM
  --ram-livre 4    para o treino se a RAM livre do PC ficar abaixo disso, em GB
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

from comum import TEXT_LAYERS, load_model, load_tokenizer
from conversas import load_examples
from laco import Plan, Trainer, learning_rate_share
from memoria import LowMemory, limit_vram, ram_guard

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
    parser.add_argument("--folga-vram", type=float, default=1.0, help="GB livres na placa")
    parser.add_argument("--ram-livre", type=float, default=4.0, help="GB de RAM que ficam livres")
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
    )


def train_within_limits(trainer, training, validation, save_partial):
    """Treina. Se faltar memória, guarda o que aprendeu e para, em vez de travar o PC."""
    started = False
    try:
        trainer.try_largest(training)
        started = True
        return trainer.run(training, validation)
    except (LowMemory, torch.cuda.OutOfMemoryError) as reason:
        if started:
            save_partial()
        raise SystemExit(f"treino parado por falta de memória: {reason}")


def main():
    arguments = parse_arguments()
    random.seed(arguments.semente)
    torch.manual_seed(arguments.semente)

    limit = limit_vram(arguments.folga_vram)
    print(f"placa: o treino pode usar até {limit:.1f} GB")
    check_memory = ram_guard(arguments.ram_livre)
    tokenizer = load_tokenizer(arguments.modelo)
    training = load_examples(tokenizer, Path(arguments.dados) / "treino.jsonl")
    validation = load_examples(tokenizer, Path(arguments.dados) / "validacao.jsonl")

    model = model_to_train(arguments.modelo, arguments.continuar)
    model.print_trainable_parameters()
    model.train()

    plan = plan_for(arguments, len(training))
    learnable = [parameter for parameter in model.parameters() if parameter.requires_grad]
    optimizer = torch.optim.AdamW(learnable, lr=arguments.taxa, weight_decay=0.01)
    schedule = torch.optim.lr_scheduler.LambdaLR(
        optimizer, lambda step: learning_rate_share(step, plan.total_steps)
    )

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
    )

    def save_partial():
        # Um ensaio não guarda nada. A pasta é outra, para não cobrir as peças de uma volta completa.
        if not plan.is_rehearsal:
            partial = f"{arguments.saida}-parcial"
            model.save_pretrained(partial)
            print(f"peças até aqui salvas em {partial} (dá para usar em --continuar)")

    minutes = train_within_limits(trainer, training, validation, save_partial)

    print(f"treino terminado em {minutes:.1f} min")
    if not arguments.passos:
        print(f"peças treinadas salvas em {arguments.saida}")


if __name__ == "__main__":
    main()
