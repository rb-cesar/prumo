/* Os eventos: o que acontece fora do motor e o faz andar. Quem usa o motor entrega um a um. */

import type { FlowData } from "../model/data.ts";

/** Algo que aconteceu num serviço de fora (Agenda, GitHub), já no formato do motor. */
export type ExternalSignal = {
  kind: "external";
  /** Qual serviço: `google-calendar`. */
  service: string;
  /** O que aconteceu, no nome que o plugin do serviço dá. */
  type: string;
  /** Onde, dentro do serviço: a agenda, o repositório. */
  channel: string;
  /** Diferente para cada acontecimento: o mesmo sinal nunca começa duas execuções. */
  key: string;
  /** Quando aconteceu no serviço; no que ainda vai começar, a hora do começo. */
  at: Date;
  now: Date;
  taskId: string | null;
  data: FlowData;
};

/** Algo que aconteceu fora do motor e pode começar um fluxo. */
export type FlowSignal =
  | {
      kind: "task";
      change: "created" | "closed" | "reopened" | "due-changed" | "amount-changed";
      /** Diferente para cada acontecimento: o mesmo sinal nunca começa duas execuções. */
      key: string;
      task: { id: string; milestoneId: string | null; data: FlowData };
    }
  | ExternalSignal
  | {
      /** Uma tarefa aberta que tem prazo. Chega a cada olhada do relógio. */
      kind: "task-due";
      now: Date;
      timeZone?: string;
      /** `AAAA-MM-DD`. */
      dueDate: string;
      task: { id: string; milestoneId: string | null; data: FlowData };
    }
  | { kind: "tick"; now: Date; timeZone?: string };
