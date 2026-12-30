import { generateId } from "@prumo/shared/helpers/ids";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import {
  calendarChangeOf,
  emptyFields,
  fieldsOf,
  requestOf,
  type TaskFormFields,
} from "./task-form";

export type TaskFormSheetProps = {
  /** A tarefa que se edita; sem ela, cria-se uma. */
  task?: ListedTask;
  /** O milestone que já vem escolhido numa tarefa nova. */
  milestoneId?: string;
  onClose: () => void;
  /** Depois de excluir a tarefa que se editava. */
  onRemoved?: () => void;
};

export function useTaskFormSheet({ task, milestoneId, onClose, onRemoved }: TaskFormSheetProps) {
  const tasks = useTaskQueries();
  const { milestones } = useMilestoneQueries();
  // O id nasce com a folha: tocar duas vezes em salvar não cria duas tarefas.
  const [newTaskId] = useState(generateId);
  const [fields, setFields] = useState<TaskFormFields>(() =>
    task === undefined ? { ...emptyFields(), milestoneId: milestoneId ?? "" } : fieldsOf(task),
  );
  const [errorText, setErrorText] = useState<string | null>(null);
  const [needsProfile, setNeedsProfile] = useState(false);
  const report = (reason: string) => {
    setNeedsProfile(reason === "calendar-not-connected");
    setErrorText(failureMapper.toText(reason));
  };

  return {
    view: {
      title: task === undefined ? "Nova tarefa" : task.title,
      submitLabel: task === undefined ? "Criar" : "Salvar",
      canRemove: task !== undefined,
      fields,
      today: tasks.today,
      isWriting: tasks.isWriting,
      milestoneOptions: [
        { value: "", label: "Nenhum" },
        ...milestones
          .filter(({ id, closedDate }) => closedDate === null || id === fields.milestoneId)
          .map(({ id, title }) => ({ value: id, label: title })),
      ],
      errorText,
      needsProfile,
    },
    actions: {
      change: (change: Partial<TaskFormFields>) =>
        setFields((current) => ({ ...current, ...change })),
      async submit(): Promise<void> {
        const request = { ...requestOf(fields), ...calendarChangeOf(fields, task) };
        const outcome =
          task === undefined
            ? await tasks.create({ id: newTaskId, ...request })
            : await tasks.edit(task.id, request);
        if (outcome.ok) onClose();
        else report(outcome.reason);
      },
      async remove(): Promise<void> {
        if (task === undefined) return;
        const outcome = await tasks.remove(task.id);
        if (!outcome.ok) return report(outcome.reason);
        onClose();
        onRemoved?.();
      },
    },
  };
}
