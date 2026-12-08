import { vi } from "vitest";

/** O "hoje" dos testes de tela: uma sexta-feira, no ciclo de 8 a 14 nov. */
export const today = "2026-11-13";

/** Para o relógio do app num dia. Só a data é simulada: as esperas do teste continuam valendo. */
export function freezeDay(day: string = today): void {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${day}T12:00:00`));
}
