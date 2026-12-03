"""Treino leve (LoRA): o modelo fica como veio e só pequenas peças novas aprendem.

Uso, com o Python do ambiente de treino:
  python treinar.py --modelo D:/ia/prumo-treino/modelo --dados D:/ia/prumo-treino/dados \
      --saida D:/ia/prumo-treino/saida/gastos-1
  --passos 10   só um ensaio, para medir velocidade e memória
  --continuar PASTA   parte das peças já treinadas (de uma volta anterior) em vez de peças novas
"""

import argparse
import json
import math
import os
import random
import time
from pathlib import Path

# Antes de carregar o torch: blocos de memória que crescem em vez de ficarem presos a um tamanho.
# Sem isso, exemplos de tamanhos diferentes enchem a placa e o Windows passa a usar a RAM (muito mais lento).
os.environ.setdefault("PYTORCH_ALLOC_CONF", "expandable_segments:True")

import torch
from peft import LoraConfig, PeftModel, get_peft_model

from comum import END_OF_ANSWER, TEXT_LAYERS, load_model, load_tokenizer, prompt_ids

IGNORED = -100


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
    parser.add_argument("--continuar", default="", help="pasta com peças já treinadas")
    return parser.parse_args()


def encode_conversation(tokenizer, conversation):
    """Devolve (entrada, alvo). O modelo só é cobrado pelo que ele mesmo escreve."""
    *request, answer = conversation["mensagens"]
    request_ids = prompt_ids(tokenizer, request)
    answer_ids = tokenizer(
        answer["content"] + END_OF_ANSWER + "\n", add_special_tokens=False
    ).input_ids
    return request_ids + answer_ids, [IGNORED] * len(request_ids) + answer_ids


def load_examples(tokenizer, file):
    lines = Path(file).read_text(encoding="utf-8").splitlines()
    return [encode_conversation(tokenizer, json.loads(line)) for line in lines if line]


def to_batch(examples, pad_id):
    longest = max(len(ids) for ids, _ in examples)
    pad = lambda values, filler: values + [filler] * (longest - len(values))
    return {
        "input_ids": torch.tensor([pad(ids, pad_id) for ids, _ in examples], device="cuda"),
        "labels": torch.tensor([pad(labels, IGNORED) for _, labels in examples], device="cuda"),
        "attention_mask": torch.tensor(
            [pad([1] * len(ids), 0) for ids, _ in examples], device="cuda"
        ),
    }


def batches_of(examples, size, pad_id):
    for start in range(0, len(examples), size):
        yield to_batch(examples[start : start + size], pad_id)


def validation_loss(model, examples, size, pad_id):
    model.eval()
    with torch.no_grad():
        losses = [
            model(**batch, use_cache=False).loss.item()
            for batch in batches_of(examples, size, pad_id)
        ]
    model.train()
    return sum(losses) / len(losses)


def learning_rate_share(step, total_steps):
    """Sobe nos primeiros 5% dos passos e depois desce suavemente até zero."""
    warmup_steps = max(1, total_steps // 20)
    if step < warmup_steps:
        return (step + 1) / warmup_steps
    progress = (step - warmup_steps) / max(1, total_steps - warmup_steps)
    return 0.5 * (1 + math.cos(math.pi * progress))


def main():
    arguments = parse_arguments()
    random.seed(arguments.semente)
    torch.manual_seed(arguments.semente)

    tokenizer = load_tokenizer(arguments.modelo)
    training = load_examples(tokenizer, Path(arguments.dados) / "treino.jsonl")
    validation = load_examples(tokenizer, Path(arguments.dados) / "validacao.jsonl")

    lora = LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, target_modules=TEXT_LAYERS)
    base_model = load_model(arguments.modelo)
    # Gasta menos memória: recalcula as contas de cada camada em vez de guardá-las.
    base_model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
    base_model.enable_input_require_grads()
    if arguments.continuar:
        model = PeftModel.from_pretrained(base_model, arguments.continuar, is_trainable=True)
    else:
        model = get_peft_model(base_model, lora)
    model.print_trainable_parameters()
    model.train()

    # Um passo é um ajuste do modelo, feito com lote x acumula frases.
    phrases_per_step = arguments.lote * arguments.acumula
    steps_per_epoch = len(training) // phrases_per_step
    total_steps = arguments.passos or steps_per_epoch * arguments.epocas
    learnable = [parameter for parameter in model.parameters() if parameter.requires_grad]
    optimizer = torch.optim.AdamW(learnable, lr=arguments.taxa, weight_decay=0.01)
    schedule = torch.optim.lr_scheduler.LambdaLR(
        optimizer, lambda step: learning_rate_share(step, total_steps)
    )

    longest = max(len(ids) for ids, _ in training)
    print(f"{len(training)} frases, {total_steps} passos, maior conversa: {longest} tokens")
    started_at = time.time()
    step = 0
    while step < total_steps:
        random.shuffle(training)
        for first in range(0, steps_per_epoch * phrases_per_step, phrases_per_step):
            group = training[first : first + phrases_per_step]
            step_loss = 0.0
            for batch in batches_of(group, arguments.lote, tokenizer.pad_token_id):
                loss = model(**batch, use_cache=False).loss / arguments.acumula
                loss.backward()
                step_loss += loss.item()
            torch.nn.utils.clip_grad_norm_(learnable, 1.0)
            optimizer.step()
            schedule.step()
            optimizer.zero_grad()
            torch.cuda.empty_cache()
            step += 1
            if step % 25 == 0 or step == total_steps or (arguments.passos and step % 2 == 0):
                elapsed = time.time() - started_at
                memory = torch.cuda.max_memory_reserved() / 1e9
                print(
                    f"passo {step}/{total_steps} erro {step_loss:.4f} "
                    f"{elapsed / step:.2f} s/passo memoria {memory:.1f} GB",
                    flush=True,
                )
            finished_round = step % steps_per_epoch == 0 or step == total_steps
            if finished_round and not arguments.passos:
                checked = validation_loss(model, validation, arguments.lote, tokenizer.pad_token_id)
                print(f"validacao no passo {step}: erro {checked:.4f}", flush=True)
                # Salva a cada volta: uma interrupção não perde o treino inteiro.
                model.save_pretrained(arguments.saida)
            if step == total_steps:
                break

    minutes = (time.time() - started_at) / 60
    print(f"treino terminado em {minutes:.1f} min")
    if not arguments.passos:
        print(f"peças treinadas salvas em {arguments.saida}")


if __name__ == "__main__":
    main()
