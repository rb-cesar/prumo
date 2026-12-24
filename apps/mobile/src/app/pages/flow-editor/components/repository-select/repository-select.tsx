import { Field } from "@/app/components/molecules/field";
import { useRepositorySelect } from "./use-repository-select";

type RepositorySelectProps = {
  value: string | null;
  onChange: (value: string | null) => void;
};

/** Em qual repositório. Sem conta conectada, diz onde conectar. */
export function RepositorySelect({ value, onChange }: RepositorySelectProps) {
  const { view } = useRepositorySelect(value);
  return (
    <>
      <Field label="Repositório">
        <Field.Select value={value ?? ""} onChange={(choice) => onChange(choice || null)}>
          <option value="">Escolher…</option>
          {view.repositories.map((repository) => (
            <option key={repository} value={repository}>
              {repository}
            </option>
          ))}
        </Field.Select>
      </Field>
      {view.isEmpty ? (
        <p className="small muted">Conecte o GitHub em Flow, aba Conexões, para escolher.</p>
      ) : null}
    </>
  );
}
