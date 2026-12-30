"""Pontos de salvamento do treino: o bastante para continuar do ajuste em que ele estava."""

import shutil
from pathlib import Path

import torch

STATE_FILE = "estado.pt"


class Checkpoint:
    """Guarda numa pasta as peças, o otimizador, o ritmo, o sorteio e o ajuste em que estava.

    `plan` descreve o treino. Só se continua um salvamento feito com o mesmo plano: com outras frases ou
    outro número de ajustes, a continuação não seria o mesmo treino.
    """

    def __init__(self, folder, plan):
        self.folder = Path(folder)
        self.previous = Path(f"{folder}-anterior")
        self.writing = Path(f"{folder}-gravando")
        self.plan = plan

    def found(self):
        """A pasta do último salvamento completo, ou None."""
        for folder in (self.folder, self.previous):
            if (folder / STATE_FILE).exists():
                return folder
        return None

    def save(self, model, optimizer, schedule, step):
        # Grava ao lado e só então troca: um PC que trava no meio não estraga o salvamento anterior.
        shutil.rmtree(self.writing, ignore_errors=True)
        model.save_pretrained(self.writing)
        state = {
            "plan": self.plan,
            "step": step,
            "optimizer": optimizer.state_dict(),
            "schedule": schedule.state_dict(),
            "torch_rng": torch.get_rng_state(),
            "cuda_rng": torch.cuda.get_rng_state(),
        }
        torch.save(state, self.writing / STATE_FILE)
        if self.folder.exists():
            shutil.rmtree(self.previous, ignore_errors=True)
            self.folder.rename(self.previous)
        self.writing.rename(self.folder)
        shutil.rmtree(self.previous, ignore_errors=True)

    def restore(self, optimizer, schedule):
        """Devolve o ajuste em que o salvamento parou."""
        state = torch.load(self.found() / STATE_FILE, map_location="cpu", weights_only=True)
        if state["plan"] != self.plan:
            raise SystemExit(f"O salvamento é de outro treino: {state['plan']} não é {self.plan}.")
        optimizer.load_state_dict(state["optimizer"])
        schedule.load_state_dict(state["schedule"])
        torch.set_rng_state(state["torch_rng"])
        torch.cuda.set_rng_state(state["cuda_rng"])
        return state["step"]

    def discard(self):
        for folder in (self.folder, self.previous, self.writing):
            shutil.rmtree(folder, ignore_errors=True)
