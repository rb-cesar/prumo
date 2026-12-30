import { type FieldSpec, rowsField, type Settings, textField } from "./field-spec";

const file = textField("file", "Qual arquivo", { placeholder: "{arquivo_id}" });
const name = textField("name", "Nome", { placeholder: "Resumo {data}" });
const lines = rowsField("lines", "Conteúdo", "Linha");

export function driveFields(settings: Settings): FieldSpec[] {
  const operation = (settings.operation as string | undefined) ?? "create";
  if (operation === "list") return [];
  if (operation === "create") return [name, lines];
  if (operation === "change") return [file, name, lines];
  return [file];
}
