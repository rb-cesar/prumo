/* Os eventos: o que acontece fora do motor e o faz andar. Quem usa o motor entrega um a um. */

import type { FlowData } from "../model/data.ts";

/** O evento da agenda, com a tarefa ligada a ele, se houver. */
export type CalendarSignalEvent = { taskId: string | null; data: FlowData };

/** Algo que aconteceu fora do motor e pode começar um fluxo. */
export type FlowSignal =
  | {
      kind: "task";
      change: "created" | "closed" | "reopened" | "due-changed" | "amount-changed";
      /** Diferente para cada acontecimento: o mesmo sinal nunca começa duas execuções. */
      key: string;
      task: { id: string; milestoneId: string | null; data: FlowData };
    }
  | {
      kind: "calendar";
      change: "created" | "changed" | "cancelled";
      /** Diferente para cada acontecimento. */
      key: string;
      /** Quando o evento foi mexido na agenda. */
      changedAt: Date;
      event: CalendarSignalEvent;
    }
  | {
      /** Um evento com hora que vai começar. Chega de novo a cada olhada, até começar. */
      kind: "calendar-upcoming";
      now: Date;
      startsAt: Date;
      /** O evento e o horário: remarcar avisa de novo. */
      key: string;
      event: CalendarSignalEvent;
    }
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
