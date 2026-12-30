import {
  type FieldContext,
  type FieldSpec,
  namedField,
  rowsField,
  type Settings,
  textField,
  valueField,
} from "./field-spec";

export function sheetsFields(settings: Settings, { spreadsheets }: FieldContext): FieldSpec[] {
  const operation = settings.operation as string;
  if (operation === "create") {
    return [
      textField("name", "Nome da planilha", { placeholder: "Contas {data}" }),
      rowsField("columns", "Títulos das colunas", "Coluna"),
    ];
  }
  const sheet = namedField(
    "spreadsheet",
    "Planilha",
    spreadsheets,
    "Só aparecem as planilhas criadas por aqui. Comece com “Criar planilha”.",
  );
  const row = valueField("row", "Número da linha", "number", "2 ou {linha}");
  if (operation === "add-row") return [sheet, rowsField("columns", "Valores", "Coluna")];
  if (operation === "change-row") {
    return [sheet, row, rowsField("columns", "Valores novos (vazio não muda)", "Coluna")];
  }
  if (operation === "delete-row") return [sheet, row];
  return [sheet];
}
