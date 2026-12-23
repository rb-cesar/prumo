/* Os eventos: o que acontece fora do motor e o faz andar. Quem usa o motor entrega um a um. */

import type { FlowData } from "../model/data.ts";

/** Algo que aconteceu fora do motor e pode começar um fluxo. */
export type FlowSignal =
  | {
      kind: "task";
      change: "created" | "closed";
      /** Diferente para cada acontecimento: o mesmo sinal nunca começa duas execuções. */
      key: string;
      task: { id: string; milestoneId: string | null; data: FlowData };
    }
  | { kind: "tick"; now: Date; timeZone?: string };
