import { useState } from "react";
import { useFinanceController } from "@/controllers/finance.controller";
import { useMilestoneController } from "@/controllers/milestone.controller";
import { useTaskController } from "@/controllers/task.controller";
import { generateId } from "@/helpers/ids";
import type { Task } from "@/schemas/task.schema";
import { emptyFields, fieldsOf, REFUSAL_TEXTS, requestOf, type TaskFormFields } from "./task-form";

export type TaskFormSheetProps = {
  /** A tarefa que se edita; sem ela, cria-se uma. */
  task?: Task;
  /** Os campos que já vêm preenchidos numa tarefa nova. */
  startingWith?: Partial<TaskFormFields>;
  onClose: () => void;
  /** Depois de excluir a tarefa que se editava. */
  onRemoved?: () => void;
};

const CLOSED_LABELS = {
  none: "Já foi feita",
  expense: "Já foi paga",
  income: "Já foi recebida",
};

export function useTaskFormSheet({ task, startingWith, onClose, onRemoved }: TaskFormSheetProps) {
  const tasks = useTaskController();
  const { milestones } = useMilestoneController();
  const { envelopes } = useFinanceController();
  // O id nasce com a folha: tocar duas vezes em salvar não cria duas tarefas.
  const [newTaskId] = useState(generateId);
  const [fields, setFields] = useState<TaskFormFields>(() =>
    task === undefined
      ? { ...emptyFields(tasks.today), ...startingWith }
      : fieldsOf(task, tasks.today),
  );
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    view: {
      title: task === undefined ? "Nova tarefa" : "Editar tarefa",
      submitLabel: task === undefined ? "Criar tarefa" : "Salvar",
      canRemove: task !== undefined,
      fields,
      today: tasks.today,
      closedLabel: CLOSED_LABELS[fields.moneyKind],
      /** Numa tarefa que existe, quem fecha e reabre é a tela dela. */
      canChooseClosed: task === undefined,
      milestoneOptions: milestones
        .filter(({ id, closedDate }) => closedDate === null || id === fields.milestoneId)
        .map(({ id, title }) => ({ id, title })),
      envelopeOptions: envelopes.map(({ id, name }) => ({ id, name })),
      errorText,
    },
    actions: {
      change: (change: Partial<TaskFormFields>) =>
        setFields((current) => ({ ...current, ...change })),
      async submit(): Promise<void> {
        const request = requestOf(fields);
        const outcome =
          task === undefined
            ? await tasks.create({ id: newTaskId, ...request })
            : await tasks.edit(task.id, request);
        if (outcome.ok) onClose();
        else setErrorText(REFUSAL_TEXTS[outcome.reason]);
      },
      async remove(): Promise<void> {
        if (task === undefined) return;
        await tasks.remove(task.id);
        onClose();
        onRemoved?.();
      },
    },
  };
}
