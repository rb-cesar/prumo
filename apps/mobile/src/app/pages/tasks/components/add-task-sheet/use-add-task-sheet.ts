import { generateId } from "@prumo/shared/helpers/ids";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useTaskQueries } from "@/queries/task.queries";
import { addTaskSheetMapper, type NewTaskForm } from "./add-task-sheet.mapper";

const EMPTY_FORM: NewTaskForm = {
  title: "",
  dueDate: "",
  dueTime: "",
  priority: "medium",
  placement: "cycle",
  amountText: "",
  direction: "expense",
};

const REFUSAL_TEXTS: Record<string, string> = {
  "title-required": "Escreva o que precisa ser feito.",
  "invalid-amount": "O valor não parece certo. Use um formato como 120,50.",
  "invalid-date": "A data não parece certa.",
  "invalid-time": "O horário não parece certo. Use o formato 20:30.",
  "time-needs-due-date": "Escolha um prazo para usar o horário.",
};

type AddTaskSheetOptions = { cycleLabel: string; onClose: () => void };

export function useAddTaskSheet({ cycleLabel, onClose }: AddTaskSheetOptions) {
  const tasks = useTaskQueries();
  /** O mesmo enquanto a folha está aberta: tentar de novo não cria duas tarefas. */
  const [taskId] = useState(generateId);
  const [form, setForm] = useState<NewTaskForm>(EMPTY_FORM);
  const [errorText, setErrorText] = useState<string | null>(null);

  async function submit(): Promise<void> {
    const outcome = await tasks.create(addTaskSheetMapper.toRequest(taskId, form));
    if (outcome.ok) onClose();
    else setErrorText(REFUSAL_TEXTS[outcome.reason] ?? failureMapper.toText(outcome.reason));
  }

  return {
    state: { isWriting: tasks.isWriting },
    view: {
      form,
      errorText,
      /** Só quem tem valor diz se é a pagar ou a receber. */
      hasAmount: form.amountText.trim() !== "",
      /** Sem prazo não há horário. */
      isTimeDisabled: form.dueDate === "",
      placementOptions: [
        { value: "cycle" as const, label: `Ciclo ${cycleLabel}` },
        { value: "backlog" as const, label: "Backlog" },
      ],
    },
    actions: {
      change<Field extends keyof NewTaskForm>(field: Field, value: NewTaskForm[Field]) {
        setForm((current) => ({ ...current, [field]: value }));
      },
      /** Apagar o dia apaga também a hora. */
      changeDueDate(dueDate: string) {
        setForm((current) => ({
          ...current,
          dueDate,
          dueTime: dueDate === "" ? "" : current.dueTime,
        }));
      },
      submit,
    },
  };
}
