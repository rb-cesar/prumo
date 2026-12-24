import { useId } from "react";
import type { TextSource } from "trama-engine/editor";
import { ChipTray } from "./chip-tray";
import { usePluginForm } from "./context";
import { fieldIssue } from "./field-issue";
import { partsOf } from "./template";
import { useTemplateBox } from "./use-template-box";

type TextFieldProps = {
  label: string;
  value: TextSource | null;
  placeholder?: string;
  isRequired?: boolean;
  onChange: (value: TextSource | null) => void;
};

/** Um campo de texto em que se escreve e se tocam os dados que chegaram, no mesmo lugar. */
export function TextField(props: TextFieldProps) {
  const { label, value, placeholder = "Escreva aqui", isRequired, onChange } = props;
  const id = useId();
  const { incoming, showsMissing } = usePluginForm();
  const { box, actions } = useTemplateBox({ value, incoming, onChange });
  const issues = partsOf(value).flatMap((part) =>
    "field" in part ? (fieldIssue(incoming, { name: part.field, kind: part.kind }) ?? []) : [],
  );
  if (value === null && isRequired && showsMissing) issues.push("Falta preencher.");

  return (
    <div className="field">
      <span className="field-label" id={id}>
        {label}
      </span>
      {/* biome-ignore lint/a11y/useSemanticElements: um input não põe os dados no meio do texto */}
      <div
        ref={box}
        className="input template-box"
        role="textbox"
        tabIndex={0}
        aria-labelledby={id}
        aria-invalid={issues.length > 0}
        data-placeholder={placeholder}
        data-empty={value === null}
        contentEditable
        suppressContentEditableWarning
        onInput={actions.read}
        onClick={(event) => actions.tap(event.target)}
        onKeyUp={actions.keepCursor}
        onPointerUp={actions.keepCursor}
        onBlur={actions.keepCursor}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
        onPaste={(event) => {
          // Só o texto: o que se cola de outro app traz formatação junto.
          event.preventDefault();
          document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
        }}
      />
      <ChipTray
        label={label}
        fields={incoming.filter((field) => field.kind !== "list")}
        onPick={actions.add}
      />
      {issues.map((issue) => (
        <p key={issue} className="field-issue">
          {issue}
        </p>
      ))}
    </div>
  );
}
