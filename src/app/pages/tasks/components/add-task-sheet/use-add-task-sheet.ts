import { useState } from "react";
import { useServicesController } from "@/controllers/_controller.context";
import { useCreateTaskController } from "@/controllers/task.controller";
import { Money } from "@/helpers/money";
import type { MoneyDirection, TaskPriority, TaskRefusal, TaskScope } from "@/schemas/task.schema";
import { CycleService } from "@/services/cycle.service";

const cycleService = new CycleService();

/** O que a pessoa preenche ao adicionar uma tarefa. */
export type NewTaskForm = {
  title: string;
  dueDate: string;
  /** O horário do dia, `HH:MM`; vazio se não há. */
  dueTime: string;
  priority: TaskPriority;
  placement: TaskScope;
  amountText: string;
  direction: MoneyDirection;
};

const EMPTY_FORM: NewTaskForm = {
  title: "",
  dueDate: "",
  dueTime: "",
  priority: "medium",
  placement: "cycle",
  amountText: "",
  direction: "expense",
};

function describeFailure(reason: TaskRefusal | "amount-not-a-number"): string {
  if (reason === "title-required") return "Escreva o que precisa ser feito.";
  if (reason === "invalid-amount" || reason === "amount-not-a-number") {
    return "O valor não parece certo. Use um formato como 120,50.";
  }
  if (reason === "invalid-date") return "A data não parece certa.";
  if (reason === "invalid-time") return "O horário não parece certo. Use o formato 20:30.";
  if (reason === "time-needs-due-date") return "Escolha um prazo para usar o horário.";
  return "Não foi possível salvar a tarefa.";
}

export function useAddTaskSheet({ onClose }: { onClose: () => void }) {
  const { taskService, clock, generateId } = useServicesController();
  const createTask = useCreateTaskController(taskService);
  const [form, setForm] = useState<NewTaskForm>(EMPTY_FORM);
  const [errorText, setErrorText] = useState<string | null>(null);

  const cycleLabel = cycleService.containing(clock.today()).label;

  async function submit(): Promise<void> {
    const wantsMoney = form.amountText.trim() !== "";
    const typedInCents = Money.parse(form.amountText)?.cents ?? 0;
    // Tarefa com valor é sempre maior que zero.
    if (wantsMoney && typedInCents <= 0) {
      setErrorText(describeFailure("amount-not-a-number"));
      return;
    }

    const outcome = await createTask.mutateAsync({
      id: generateId(),
      title: form.title,
      priority: form.priority,
      dueDate: form.dueDate === "" ? null : form.dueDate,
      dueTime: form.dueTime === "" ? null : form.dueTime,
      placement: form.placement,
      money: wantsMoney
        ? { amountInCents: typedInCents, direction: form.direction, envelopeId: null }
        : null,
    });
    if (outcome.ok) onClose();
    else setErrorText(describeFailure(outcome.reason));
  }

  return {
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
