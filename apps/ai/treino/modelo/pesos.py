"""Os arquivos de pesos do modelo: ler, trocar os treinados e gravar o modelo completo."""

import re
import shutil

import torch
from safetensors import safe_open
from safetensors.torch import save_file

from comum import TEXT_LAYERS

WEIGHTS_FILE = "model.safetensors-00001-of-00001.safetensors"
TRAINED_WEIGHT = TEXT_LAYERS + r"\.weight"


def read_weights(file):
    with safe_open(file, framework="pt") as weights:
        tensors = {name: weights.get_tensor(name) for name in weights.keys()}
        return tensors, weights.metadata()


def swap_trained(weights, merged):
    """Põe em `weights` os pesos treinados de `merged`. Para se nenhum mudou."""
    trained_names = [name for name in weights if re.fullmatch(TRAINED_WEIGHT, name)]
    unchanged = []
    for name in trained_names:
        trained = merged[name].to(device="cpu", dtype=weights[name].dtype)
        if torch.equal(trained, weights[name]):
            unchanged.append(name)
        weights[name] = trained
    if not trained_names or unchanged:
        raise SystemExit(f"{len(trained_names)} pesos treinados; sem mudança: {unchanged[:5]}")
    return len(trained_names)


def write_model(source, destination, weights, metadata):
    # Configuração e tokenizador vão como vieram: o treino não mexe neles.
    for file in source.iterdir():
        if file.is_file() and file.name != WEIGHTS_FILE:
            shutil.copy2(file, destination / file.name)
    save_file(weights, destination / WEIGHTS_FILE, metadata=metadata)
