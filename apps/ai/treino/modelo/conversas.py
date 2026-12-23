"""As conversas de treino viradas em números, e os lotes que o modelo lê."""

import json
from pathlib import Path

import torch

from comum import END_OF_ANSWER, prompt_ids

# Posições com este alvo não entram na conta do erro.
IGNORED = -100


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
