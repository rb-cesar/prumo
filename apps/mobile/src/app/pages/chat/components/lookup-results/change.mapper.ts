/* O que a frase pediu para mudar, comparado com o registro de agora: as linhas e o que gravar. */

import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { ChatChanges } from "@prumo/shared/schemas/chat.schema";
import type {
  EditMilestoneRequest,
  MilestoneSummary,
} from "@prumo/shared/schemas/milestone.schema";
import type { EditTaskRequest, ListedTask } from "@prumo/shared/schemas/task.schema";
import { PRIORITY_OPTIONS } from "@/app/shared/task-priority";

export type ChangeLine = { label: string; before: string; after: string };

export type Proposal<Patch> = {
  lines: ChangeLine[];
  patch: Patch;
  /** `true` conclui, `false` reabre; `null` deixa como está. */
  done: boolean | null;
  /** O que não dá para fazer, dito para a pessoa. */
  problem: string | null;
};

const NONE = "nada";

const dayText = (date: string | null, today: string) =>
  date === null ? NONE : describeDay(date, today);

const moneyText = (money: ListedTask["money"]) =>
  money === null
    ? NONE
    : `${Money.ofCents(money.amountInCents).format()} ${money.direction === "income" ? "a receber" : "a pagar"}`;

const priorityText = (priority: ListedTask["priority"]) =>
  PRIORITY_OPTIONS.find((option) => option.value === priority)?.label ?? priority;

/** Só entra o que ficaria diferente. */
function lineOf(label: string, before: string, after: string): ChangeLine[] {
  return before === after ? [] : [{ label, before, after }];
}

function moneyAfter(task: ListedTask, changes: ChatChanges): ListedTask["money"] {
  const { amountInCents, direction } = changes;
  if (amountInCents === null) return null;
  const kept = task.money;
  const nextAmount = amountInCents ?? kept?.amountInCents;
  if (nextAmount === undefined) return null;
  const nextDirection = direction ?? kept?.direction ?? "expense";
  return {
    amountInCents: nextAmount,
    direction: nextDirection,
    envelopeId: nextDirection === "expense" ? (kept?.envelopeId ?? null) : null,
  };
}

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

function ofTask(
  task: ListedTask,
  changes: ChatChanges,
  milestones: readonly MilestoneSummary[],
  today: string,
): Proposal<EditTaskRequest> {
  const patch: EditTaskRequest = {};
  const lines: ChangeLine[] = [];
  let problem: string | null = null;
  const change = (label: string, before: string, after: string, fields: EditTaskRequest) => {
    const added = lineOf(label, before, after);
    if (added.length === 0) return;
    lines.push(...added);
    Object.assign(patch, fields);
  };

  if (changes.title !== undefined) {
    change("Nome", task.title, changes.title, { title: changes.title });
  }
  let dueDate = changes.dueDate === undefined ? task.dueDate : changes.dueDate;
  // Só a hora, numa tarefa sem prazo: é para hoje.
  if (dueDate === null && changes.dueDate === undefined && changes.dueTime) dueDate = today;
  change("Prazo", dayText(task.dueDate, today), dayText(dueDate, today), { dueDate });
  const dueTime =
    dueDate === null ? null : changes.dueTime === undefined ? task.dueTime : changes.dueTime;
  change("Horário", task.dueTime ?? NONE, dueTime ?? NONE, { dueTime });
  if (changes.amountInCents !== undefined || changes.direction !== undefined) {
    const money = moneyAfter(task, changes);
    change("Valor", moneyText(task.money), moneyText(money), { money });
  }
  if (changes.priority !== undefined) {
    change("Prioridade", priorityText(task.priority), priorityText(changes.priority), {
      priority: changes.priority,
    });
  }
  if (changes.milestone !== undefined) {
    const said = changes.milestone;
    const next =
      said === null ? null : milestones.find(({ title }) => plain(title) === plain(said));
    if (next === undefined) {
      problem = `Não achei o milestone "${said}".`;
    } else {
      const current = milestones.find(({ id }) => id === task.milestoneId);
      change("Milestone", current?.title ?? NONE, next?.title ?? NONE, {
        milestoneId: next?.id ?? null,
      });
    }
  }
  const isDone = task.status === "closed";
  const done = changes.done === undefined || changes.done === isDone ? null : changes.done;
  if (done !== null) {
    lines.push({
      label: "Situação",
      before: isDone ? "Feita" : "Aberta",
      after: done ? "Feita" : "Aberta",
    });
  }
  return { lines, patch, done, problem };
}

/** Milestone só tem nome, prazo e situação. */
function ofMilestone(
  milestone: MilestoneSummary,
  changes: ChatChanges,
  today: string,
): Proposal<EditMilestoneRequest> {
  const patch: EditMilestoneRequest = {};
  const lines: ChangeLine[] = [];
  if (changes.title !== undefined && changes.title !== milestone.title) {
    lines.push({ label: "Nome", before: milestone.title, after: changes.title });
    patch.title = changes.title;
  }
  if (changes.dueDate !== undefined && changes.dueDate !== milestone.dueDate) {
    const { dueDate } = changes;
    lines.push({
      label: "Prazo",
      before: dayText(milestone.dueDate, today),
      after: dayText(dueDate, today),
    });
    patch.dueDate = dueDate;
  }
  const isDone = milestone.closedDate !== null;
  const done = changes.done === undefined || changes.done === isDone ? null : changes.done;
  if (done !== null) {
    lines.push({
      label: "Situação",
      before: isDone ? "Fechado" : "Aberto",
      after: done ? "Fechado" : "Aberto",
    });
  }
  return { lines, patch, done, problem: null };
}

export const changeMapper = { ofTask, ofMilestone };
