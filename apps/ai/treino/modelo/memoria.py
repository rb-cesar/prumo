"""Os limites de memória do treino, para o PC continuar usável enquanto ele roda."""

import psutil
import torch

GB = 1024**3
# Menos que isso na placa, o modelo nem carrega com folga para treinar.
SMALLEST_VRAM_LIMIT_GB = 3


class LowMemory(Exception):
    """O PC ficou com pouca RAM livre."""


def limit_vram(headroom_gb, ceiling_gb=None):
    """Deixa `headroom_gb` livres na placa, não passa de `ceiling_gb` e devolve o teto, em GB.

    Sem teto, quando a placa enche o driver do Windows continua na RAM, até travar o PC. Com ele, o que
    não couber vira erro. O teto parte do que está livre agora: outros programas também usam a placa.
    """
    free, total = torch.cuda.mem_get_info()
    limit = free - headroom_gb * GB
    if ceiling_gb is not None:
        limit = min(limit, ceiling_gb * GB)
    if limit < SMALLEST_VRAM_LIMIT_GB * GB:
        raise SystemExit(
            f"Só há {free / GB:.1f} GB livres na placa e o teto ficaria em {limit / GB:.1f} GB. "
            "Feche o que a estiver usando, ou suba o teto, e rode de novo."
        )
    torch.cuda.set_per_process_memory_fraction(limit / total)
    return limit / GB


def ram_guard(minimum_free_gb, memory=psutil.virtual_memory):
    """Devolve uma conferência que para o treino quando a RAM livre fica abaixo do mínimo."""

    def check():
        free = memory().available / GB
        if free < minimum_free_gb:
            raise LowMemory(f"só {free:.1f} GB de RAM livres (mínimo {minimum_free_gb} GB)")

    return check
