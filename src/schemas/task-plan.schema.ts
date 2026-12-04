/** As tarefas que a pessoa confere no chat antes de gravar. Mesmos campos do formulário "Nova tarefa". */

import { z } from "zod";
import type { TaskRefusal } from "./task.schema";

const moneyDirectionSchema = z.enum(["expense", "income"]);

const draftedTaskSchema = z.object({
  id: z.string(),
  /** O pedaço da frase que virou esta tarefa. */
  sourceText: z.string(),
  /** O título curto escrito pela IA. Vazio: o título é o próprio pedaço da frase. */
  title: z.string(),
  /** Dias a partir de hoje (0 é hoje, negativo é passado). `null`: a pessoa não disse. */
  days: z.number().nullable(),
  /** `HH:MM` em 24 horas. `null`: a pessoa não disse. */
  time: z.string().nullable(),
  /** A pessoa disse que já fez: a tarefa nasce concluída. */
  done: z.boolean(),
  amountInCents: z.number().int().nullable(),
  direction: moneyDirectionSchema.nullable(),
});

const taskCardSchema = z.object({
  id: z.string(),
  /** O que a pessoa disse, para o cartão mostrar de onde veio o título. Não se edita. */
  sourceText: z.string(),
  title: z.string(),
  /** `AAAA-MM-DD`, ou vazio se não há prazo. Como está no campo. */
  dueDate: z.string(),
  /** `HH:MM`, ou vazio. Como está no campo. */
  dueTime: z.string(),
  priority: z.enum(["high", "medium", "low"]),
  placement: z.enum(["cycle", "backlog"]),
  /** Já feita: grava concluída, hoje, no ciclo atual. */
  isDone: z.boolean(),
  /** Como está no campo; o valor em centavos sai daqui. */
  amountText: z.string(),
  direction: moneyDirectionSchema,
  isMarked: z.boolean(),
});

/** Uma tarefa como veio do motor, já com o id que ela vai ter. */
export type DraftedTask = z.output<typeof draftedTaskSchema>;
export type TaskCard = Readonly<z.output<typeof taskCardSchema>>;
/** Os cartões de tarefa em conferência, na ordem em que entraram. */
export type TaskPlan = readonly TaskCard[];
export type TaskCardChange = Partial<Omit<TaskCard, "id" | "sourceText" | "isMarked">>;

/** O que impede o cartão de ser marcado: uma regra de tarefa, ou um valor que não é número. */
export type TaskCardProblem = TaskRefusal | "amount-not-a-number";
