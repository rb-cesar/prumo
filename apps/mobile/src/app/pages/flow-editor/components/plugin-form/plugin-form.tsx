import type { ReactNode } from "react";
import { PluginFormContext, type PluginFormState } from "./context";
import { More, Operation, Outputs } from "./parts";
import { Preview, PreviewText, PreviewValue } from "./preview";
import { SelectField } from "./select-field";
import { TextField } from "./text-field";
import { TextList } from "./text-list";
import { ValueField } from "./value-field";

type PluginFormProps = Partial<PluginFormState> & {
  /** Dá a cor do plugin. */
  plugin: "task" | "github" | "sheets" | "drive" | "condition";
  children: ReactNode;
};

/**
 * A base dos formulários de Trigger e Action. Cada plugin monta o dele com estas peças e declara só o
 * que é seu; um campo especial entra como filho comum.
 */
function PluginFormRoot({
  plugin,
  incoming = [],
  showsMissing = false,
  children,
}: PluginFormProps) {
  return (
    <PluginFormContext.Provider value={{ incoming, showsMissing }}>
      <div className="plugin-form" data-plugin={plugin}>
        {children}
      </div>
    </PluginFormContext.Provider>
  );
}

export const PluginForm = Object.assign(PluginFormRoot, {
  Operation,
  Select: SelectField,
  Text: TextField,
  TextList,
  Value: ValueField,
  More,
  Preview,
  PreviewText,
  PreviewValue,
  Outputs,
});
