import type { ReactNode } from "react";
import { Icon } from "@/app/components/atoms/icon";
import { BLOCK_DISPLAYS } from "@/app/shared/flow-block-display";
import type { FlowFieldKind, InspectedScript } from "@/controllers/flow.controller";
import { signatureOf } from "./code-colors";
import { CodeText } from "./code-text";

type ScriptEditorProps = {
  body: string;
  script: InspectedScript;
  onChange: (body: string) => void;
  onFill: () => void;
};

const KIND_LABELS: Record<FlowFieldKind, string> = {
  text: "texto",
  number: "número",
  date: "data",
};

/** Linhas que fazem parte da mesma função, mas não se editam. */
function LockedLines({ children }: { children: ReactNode }) {
  return (
    <div className="code-locked">
      <pre>{children}</pre>
      <span role="img" aria-label="Linhas fixas">
        <Icon name="lock" size={14} />
      </span>
    </div>
  );
}

/** O código de um script: só o corpo da função se edita, e embaixo aparece o que sai dele. */
export function ScriptEditor({ body, script, onChange, onFill }: ScriptEditorProps) {
  const { argumentNames, sampleInput, sampleOutput, error, expectedFields, undeliveredNames } =
    script;
  const nextTitles = script.nextTypes.map((type) => BLOCK_DISPLAYS[type].title).join(", ");
  const hasResult = sampleOutput !== null;

  return (
    <>
      <div className="code-block">
        <LockedLines>
          <CodeText
            code={signatureOf(argumentNames, sampleInput)}
            argumentNames={argumentNames}
          />
        </LockedLines>
        <div className="code-body">
          {/* O texto colorido fica embaixo do campo, que é transparente: os dois têm a mesma letra. */}
          <pre aria-hidden="true">
            <CodeText code={`${body}\n`} argumentNames={argumentNames} />
          </pre>
          <textarea
            aria-label="Código do tratamento"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            value={body}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
        <LockedLines>
          <CodeText code="}" />
        </LockedLines>
      </div>

      <section>
        <h3 className="field-label">
          O próximo espera {nextTitles === "" ? null : <span className="tiny">{nextTitles}</span>}
        </h3>
        {expectedFields.length === 0 ? (
          <p className="small muted">
            {nextTitles === ""
              ? "Ligue o próximo bloco para ver o que ele espera."
              : "Nada em especial. O que sair daqui serve."}
          </p>
        ) : (
          <ul className="chip-row m-0 mt-1.5 list-none p-0">
            {expectedFields.map(({ name, kind }) => {
              const isMissing = hasResult && undeliveredNames.includes(name);
              const isDelivered = hasResult && !isMissing;
              return (
                <li
                  key={name}
                  className="chip"
                  data-tone={isMissing ? "near" : isDelivered ? "pos" : undefined}
                >
                  {hasResult ? <Icon name={isMissing ? "alert" : "check"} size={15} /> : null}
                  <strong>{name}</strong> {isMissing ? "falta" : KIND_LABELS[kind]}
                </li>
              );
            })}
          </ul>
        )}
        {hasResult && undeliveredNames.some((name) => sampleOutput[name] === undefined) ? (
          <button className="btn btn-secondary btn-block mt-2" type="button" onClick={onFill}>
            <Icon name="plus" />
            Colocar o que falta no retorno
          </button>
        ) : null}
      </section>

      <section>
        <h3 className="field-label">
          Sai <span className="tiny">com os dados de exemplo</span>
        </h3>
        <pre className="code-output" role="status" data-error={error !== null}>
          {error ??
            (hasResult ? <CodeText code={JSON.stringify(sampleOutput, null, 2)} /> : "Calculando…")}
        </pre>
      </section>
    </>
  );
}
