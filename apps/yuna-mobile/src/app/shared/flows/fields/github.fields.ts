import {
  choiceField,
  type FieldContext,
  type FieldSpec,
  type Settings,
  textField,
  valueField,
} from "./field-spec";

const repositoryField = ({ repositories }: FieldContext) =>
  choiceField(
    "repository",
    "Repositório",
    repositories.map((name) => ({ value: name, label: name })),
    "Conecte o GitHub em Integrações.",
  );

const issue = valueField("issue", "Número da issue", "number", "12 ou {numero}");
const title = textField("title", "Título", { placeholder: "Revisar {titulo}" });
const text = (label: string) => textField("text", label, { multiline: true });

export function gitHubFields(settings: Settings, context: FieldContext): FieldSpec[] {
  const operation = settings.operation as string;
  const repository = repositoryField(context);
  if (operation === "list-issues" || operation === "list-pulls") return [repository];
  if (operation === "create") return [repository, title, text("Texto")];
  if (operation === "comment") return [repository, issue, text("Comentário")];
  if (operation === "change") return [repository, issue, title, text("Texto novo")];
  return [repository, issue];
}
