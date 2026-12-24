import type { ReactNode } from "react";
import { Icon } from "@/app/components/atoms/icon";
import { signatureOf } from "./code-colors";
import { CodeText } from "./code-text";

type CodeEditorProps = {
  body: string;
  argumentNames: readonly string[];
  /** Um exemplo de cada argumento, mostrado ao lado do nome. */
  sampleInput: Readonly<Record<string, unknown>>;
  onChange: (body: string) => void;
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

/** O código de um Node: só o corpo da função se edita. */
export function CodeEditor({ body, argumentNames, sampleInput, onChange }: CodeEditorProps) {
  return (
    <div className="code-block">
      <LockedLines>
        <CodeText code={signatureOf(argumentNames, sampleInput)} argumentNames={argumentNames} />
      </LockedLines>
      <div className="code-body">
        {/* O texto colorido fica embaixo do campo, que é transparente: os dois têm a mesma letra. */}
        <pre aria-hidden="true">
          <CodeText code={`${body}\n`} argumentNames={argumentNames} />
        </pre>
        <textarea
          aria-label="Código do Node"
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
  );
}
