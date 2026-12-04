"""Junta as peças treinadas ao modelo original e grava um modelo completo, pronto para converter.

  python juntar.py --modelo D:/ia/prumo-treino/modelo \
      --adaptador D:/ia/prumo-treino/saida/gastos-1 --saida D:/ia/prumo-treino/saida/gastos-1-completo

Parte do arquivo original e troca só os pesos treinados. Regravar o modelo inteiro pelo
transformers perderia a parte "mtp", que ele não carrega, e a precisão de alguns pesos.
"""

import argparse
import re
import shutil
from pathlib import Path

import torch
from peft import PeftModel
from safetensors import safe_open
from safetensors.torch import save_file

from comum import TEXT_LAYERS, load_model

WEIGHTS_FILE = "model.safetensors-00001-of-00001.safetensors"
TRAINED_WEIGHT = TEXT_LAYERS + r"\.weight"


def parse_arguments():
    parser = argparse.ArgumentParser()
    parser.add_argument("--modelo", required=True)
    parser.add_argument("--adaptador", required=True)
    parser.add_argument("--saida", required=True)
    return parser.parse_args()


def merged_weights(model_folder, adapter_folder):
    adapted = PeftModel.from_pretrained(load_model(model_folder), adapter_folder)
    return adapted.merge_and_unload().state_dict()


def read_weights(file):
    with safe_open(file, framework="pt") as weights:
        tensors = {name: weights.get_tensor(name) for name in weights.keys()}
        return tensors, weights.metadata()


def main():
    arguments = parse_arguments()
    source = Path(arguments.modelo)
    destination = Path(arguments.saida)
    destination.mkdir(parents=True, exist_ok=True)

    merged = merged_weights(source, arguments.adaptador)
    weights, metadata = read_weights(source / WEIGHTS_FILE)
    trained_names = [name for name in weights if re.fullmatch(TRAINED_WEIGHT, name)]
    unchanged = []
    for name in trained_names:
        trained = merged[name].to(device="cpu", dtype=weights[name].dtype)
        if torch.equal(trained, weights[name]):
            unchanged.append(name)
        weights[name] = trained
    if not trained_names or unchanged:
        raise SystemExit(f"{len(trained_names)} pesos treinados; sem mudança: {unchanged[:5]}")

    # Configuração e tokenizador vão como vieram: o treino não mexe neles.
    for file in source.iterdir():
        if file.is_file() and file.name != WEIGHTS_FILE:
            shutil.copy2(file, destination / file.name)
    save_file(weights, destination / WEIGHTS_FILE, metadata=metadata)
    print(f"{len(trained_names)} de {len(weights)} pesos trocados; modelo salvo em {destination}")


if __name__ == "__main__":
    main()
