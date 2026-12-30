/* A aba Parâmetros: os campos do serviço ou, no passo de código, o que fazer e como fica. */

import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { Toggle } from "@/app/components/atoms/toggle";
import { SelectBox } from "@/app/components/molecules/select-box";
import type { useFlowStepPage } from "../use-flow-step-page";
import { CodeEditor } from "./code-editor";
import { DataItems } from "./data-items";
import { StepField } from "./step-field";

type Page = ReturnType<typeof useFlowStepPage>;
export type ViewPage = Page & { view: NonNullable<Page["view"]> };

function CodeSettings({ view, actions }: ViewPage) {
  const { node } = view;
  if (node.type !== "node") return null;
  return (
    <>
      <CodeEditor
        key={node.id}
        names={view.codeNames}
        body={node.settings.body}
        onChange={(body) => actions.changeSettings({ ...node.settings, body })}
      />
      <Text variant="heading">Como fica</Text>
      <DataItems items={view.output} empty="Nada saiu ainda." />
    </>
  );
}

function ServiceSettings({ view, actions }: ViewPage) {
  const { node, context, sample } = view;
  return (
    <>
      {view.perItem === null ? null : (
        <SelectBox
          label="Agir"
          options={view.perItem}
          chosen={[view.list]}
          onPick={actions.changeList}
        />
      )}
      {view.params.map((param) => (
        <StepField
          key={`${node.id}:${param.name}:${view.list}`}
          param={param}
          settings={node.settings as Record<string, unknown>}
          context={context}
          sample={sample}
          onChange={actions.changeSettings}
        />
      ))}
      {view.isTrigger ? null : (
        <View className="flex-row items-center justify-between">
          <Text>Pedir o meu ok antes</Text>
          <Toggle
            value={node.asksFirst}
            label="Pedir o meu ok antes"
            onChange={actions.changeAsksFirst}
          />
        </View>
      )}
    </>
  );
}

export function StepSettings(page: ViewPage) {
  return page.view.isCode ? <CodeSettings {...page} /> : <ServiceSettings {...page} />;
}
