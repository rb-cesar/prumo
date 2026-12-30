import {
  choiceField,
  type FieldContext,
  type FieldSpec,
  namedOptions,
  options,
  type Settings,
  valueField,
} from "./field-spec";

const which = (settings: Settings, context: FieldContext): FieldSpec => {
  const fromData = typeof settings.idField === "string" ? settings.idField : null;
  return {
    input: "choice",
    key: "milestoneId",
    label: "Qual milestone",
    options: [
      ...(fromData ? [{ value: `{${fromData}}`, label: `{${fromData}}` }] : []),
      ...namedOptions(context.milestones),
    ],
    emptyHint: "Ainda não há milestones.",
    read: (current) =>
      typeof current.idField === "string"
        ? `{${current.idField}}`
        : String(current.milestoneId ?? ""),
    write: (current, value) =>
      value.startsWith("{")
        ? { ...current, idField: value.slice(1, -1), milestoneId: null }
        : { ...current, idField: null, milestoneId: value },
  };
};

const name = valueField("title", "Nome", "text", "Reforma ou {titulo}");
const dueDate = valueField("dueDate", "Prazo", "date", "25/01/2027 ou {prazo}");

export function milestoneFields(settings: Settings, context: FieldContext): FieldSpec[] {
  const operation = (settings.operation as string | undefined) ?? "create-task";
  if (operation === "list") {
    const situations = options({ open: "Abertos", closed: "Fechados", all: "Todos" });
    return [choiceField("situation", "Quais", situations)];
  }
  if (operation === "create") return [name, dueDate];
  if (operation === "create-task") {
    return [
      which(settings, context),
      name,
      dueDate,
      valueField("amount", "Valor", "number", "45,90 ou {valor}"),
      choiceField(
        "direction",
        "Se tiver valor, é",
        options({ expense: "A pagar", income: "A receber" }),
      ),
    ];
  }
  if (operation === "change") return [which(settings, context), name, dueDate];
  return [which(settings, context)];
}
