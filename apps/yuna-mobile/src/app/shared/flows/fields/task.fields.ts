import {
  type ChoiceSpec,
  choiceField,
  type FieldContext,
  type FieldSpec,
  namedOptions,
  options,
  type Settings,
  textField,
  valueField,
} from "./field-spec";

type Target =
  | { from: "flow" }
  | { from: "task"; taskId: string | null }
  | { from: "field"; name: string };

const FLOW = "flow";

/** Qual tarefa: a que começou o fluxo, a de um dado que chega ou uma escolhida. */
function targetField({ kinds, tasks }: FieldContext): ChoiceSpec {
  const arriving = Object.keys(kinds).filter((name) => name === "id" || name.endsWith("_id"));
  return {
    input: "choice",
    key: "target",
    label: "Qual tarefa",
    options: [
      { value: FLOW, label: "A que começou o fluxo" },
      ...arriving.map((name) => ({ value: `{${name}}`, label: `{${name}}` })),
      ...namedOptions(tasks),
    ],
    read: (settings) => {
      const target = settings.target as Target;
      if (target.from === "field") return `{${target.name}}`;
      return target.from === "task" ? (target.taskId ?? "") : FLOW;
    },
    write: (settings, value) => {
      const field = /^\{(.+)\}$/.exec(value)?.[1];
      const target: Target = field
        ? { from: "field", name: field }
        : value === FLOW
          ? { from: "flow" }
          : { from: "task", taskId: value };
      return { ...settings, target };
    },
  };
}

const milestoneField = (context: FieldContext) =>
  choiceField("milestoneId", "Milestone", [
    { value: "", label: "Nenhum" },
    ...namedOptions(context.milestones),
  ]);

const direction = choiceField(
  "direction",
  "Se tiver valor, é",
  options({ expense: "A pagar", income: "A receber" }),
);

type Filter = { situation: string; money: string; milestoneId: string | null };

const filterField = (key: keyof Filter, label: string, choices: ChoiceSpec["options"]) => ({
  input: "choice" as const,
  key: `filter.${key}`,
  label,
  options: choices,
  read: (settings: Settings) => (settings.filter as Filter)[key] ?? "",
  write: (settings: Settings, value: string) => ({
    ...settings,
    filter: { ...(settings.filter as Filter), [key]: value === "" ? null : value },
  }),
});

export function taskFields(settings: Settings, context: FieldContext): FieldSpec[] {
  const operation = settings.operation as string;
  if (operation === "list") {
    return [
      filterField(
        "situation",
        "Quais",
        options({ open: "Abertas", closed: "Concluídas", all: "Todas" }),
      ),
      filterField(
        "money",
        "Valor",
        options({ any: "Tanto faz", expense: "A pagar", income: "A receber" }),
      ),
      filterField("milestoneId", "Milestone", [
        { value: "", label: "Qualquer" },
        ...namedOptions(context.milestones),
      ]),
    ];
  }
  if (operation === "create") {
    return [
      textField("title", "Nome", { placeholder: "Pagar {titulo}" }),
      valueField("dueDate", "Prazo", "date", "25/01/2027 ou {prazo}"),
      valueField("amount", "Valor", "number", "45,90 ou {valor}"),
      direction,
      milestoneField(context),
    ];
  }
  const target = targetField(context);
  if (operation === "change-title") {
    return [target, textField("newTitle", "Nome novo", { placeholder: "{titulo} (revisado)" })];
  }
  if (operation === "change-due-date") {
    return [target, valueField("value", "Prazo novo", "date", "25/01/2027")];
  }
  if (operation === "change-amount") {
    return [target, valueField("value", "Valor novo", "number", "45,90")];
  }
  return [target];
}
