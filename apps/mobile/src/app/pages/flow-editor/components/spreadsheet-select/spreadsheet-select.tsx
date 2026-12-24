import { Field } from "@/app/components/molecules/field";
import { Notice } from "@/app/components/molecules/notice";
import { useSpreadsheetSelect } from "./use-spreadsheet-select";

type Spreadsheet = { id: string; name: string };

type SpreadsheetSelectProps = {
  value: Spreadsheet | null;
  onChange: (value: Spreadsheet | null) => void;
};

/** Em qual planilha. Só as que o Prumo criou aparecem; dá para criar uma aqui mesmo. */
export function SpreadsheetSelect({ value, onChange }: SpreadsheetSelectProps) {
  const { view, actions } = useSpreadsheetSelect(value, onChange);
  return (
    <>
      <Field label="Planilha">
        <Field.Select value={value?.id ?? ""} onChange={actions.pick}>
          <option value="">Escolher…</option>
          {view.options.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Field.Select>
      </Field>
      {view.hint === "" ? null : <p className="small muted">{view.hint}</p>}
      {view.canCreate ? (
        <div className="row">
          <input
            className="input grow"
            aria-label="Nome da planilha nova"
            placeholder="Nome da planilha nova"
            maxLength={100}
            value={view.newName}
            onChange={({ target }) => actions.write(target.value)}
          />
          <button
            className="btn btn-secondary"
            type="button"
            disabled={view.newName.trim() === ""}
            onClick={() => void actions.create()}
          >
            Criar
          </button>
        </div>
      ) : null}
      <Notice text={view.noticeText} />
    </>
  );
}
