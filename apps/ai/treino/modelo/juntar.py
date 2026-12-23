"""Junta as peças treinadas ao modelo original e grava um modelo completo, pronto para converter.

  python juntar.py --modelo D:/ia/prumo-treino/modelo \
      --adaptador D:/ia/prumo-treino/saida/gastos-1 --saida D:/ia/prumo-treino/saida/gastos-1-completo

Parte do arquivo original e troca só os pesos treinados. Regravar o modelo inteiro pelo
transformers perderia a parte "mtp", que ele não carrega, e a precisão de alguns pesos.
"""

import argparse
from pathlib import Path

from peft import PeftModel

from comum import load_model
from pesos import WEIGHTS_FILE, read_weights, swap_trained, write_model

def parse_arguments():
    parser = argparse.ArgumentParser()
    parser.add_argument("--modelo", required=True)
    parser.add_argument("--adaptador", required=True)
    parser.add_argument("--saida", required=True)
    return parser.parse_args()


def merged_weights(model_folder, adapter_folder):
    adapted = PeftModel.from_pretrained(load_model(model_folder), adapter_folder)
    return adapted.merge_and_unload().state_dict()


def main():
    arguments = parse_arguments()
    source = Path(arguments.modelo)
    destination = Path(arguments.saida)
    destination.mkdir(parents=True, exist_ok=True)

    merged = merged_weights(source, arguments.adaptador)
    weights, metadata = read_weights(source / WEIGHTS_FILE)
    swapped = swap_trained(weights, merged)
    write_model(source, destination, weights, metadata)
    print(f"{swapped} de {len(weights)} pesos trocados; modelo salvo em {destination}")


if __name__ == "__main__":
    main()
