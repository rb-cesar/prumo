"""Faz o modelo responder uma lista de pedidos, no PC, sem formato travado.

Os pedidos vêm do avaliador (--exportar) e as respostas voltam para ele (--respostas):
  python responder.py --modelo D:/ia/prumo-treino/modelo --pedidos pedidos.json \
      --saida respostas.json [--adaptador D:/ia/prumo-treino/saida/gastos-1]
"""

import argparse
import json
from pathlib import Path

import torch
from peft import PeftModel

from comum import END_OF_ANSWER, load_model, load_tokenizer, prompt_ids
from memoria import limit_vram

LONGEST_ANSWER_TOKENS = 600
VRAM_HEADROOM_GB = 1.0


def parse_arguments():
    parser = argparse.ArgumentParser()
    parser.add_argument("--modelo", required=True)
    parser.add_argument("--pedidos", required=True)
    parser.add_argument("--saida", required=True)
    parser.add_argument("--adaptador")
    return parser.parse_args()


class Answerer:
    """Responde um pedido com um modelo já carregado."""

    def __init__(self, model, tokenizer):
        self.model = model
        self.tokenizer = tokenizer

    def answer(self, messages):
        tokenizer = self.tokenizer
        ids = torch.tensor([prompt_ids(tokenizer, messages)], device="cuda")
        stop_ids = [tokenizer.convert_tokens_to_ids(END_OF_ANSWER), tokenizer.pad_token_id]
        output = self.model.generate(
            input_ids=ids,
            attention_mask=torch.ones_like(ids),
            max_new_tokens=LONGEST_ANSWER_TOKENS,
            do_sample=False,
            eos_token_id=stop_ids,
            pad_token_id=tokenizer.pad_token_id,
        )
        return tokenizer.decode(output[0][ids.shape[1] :], skip_special_tokens=True).strip()


def load_answerer(model_folder, adapter_folder):
    tokenizer = load_tokenizer(model_folder)
    model = load_model(model_folder)
    if adapter_folder:
        model = PeftModel.from_pretrained(model, adapter_folder)
    model.eval()
    return Answerer(model, tokenizer)


def answer_all(answerer, requests):
    answers = {}
    for position, request in enumerate(requests, start=1):
        answers[request["frase"]] = answerer.answer(request["mensagens"])
        print(f"{position}/{len(requests)}", flush=True)
    return answers


def main():
    arguments = parse_arguments()
    limit_vram(VRAM_HEADROOM_GB)
    answerer = load_answerer(arguments.modelo, arguments.adaptador)
    requests = json.loads(Path(arguments.pedidos).read_text(encoding="utf-8"))
    answers = answer_all(answerer, requests)
    Path(arguments.saida).write_text(
        json.dumps(answers, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
