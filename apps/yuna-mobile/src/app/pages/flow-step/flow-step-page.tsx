import { View } from "react-native";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Toggle } from "@/app/components/atoms/toggle";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { OptionChips } from "@/app/components/molecules/option-chips";
import { Screen } from "@/app/components/molecules/screen";
import { CodeEditor } from "./components/code-editor";
import { ItemView } from "./components/item-view";
import { StepField } from "./components/step-field";
import { type StepTab, useFlowStepPage } from "./use-flow-step-page";

type Page = ReturnType<typeof useFlowStepPage>;
type Props = Page & { view: NonNullable<Page["view"]> };

const TABS: { value: StepTab; label: string }[] = [
  { value: "input", label: "Entrada" },
  { value: "settings", label: "Parâmetros" },
  { value: "output", label: "Saída" },
];

const NOTHING_ARRIVES = "Nada chegou até aqui no teste.";
const TEST_NOTE = "Resultado do teste: nada foi criado, mudado ou apagado.";

function Settings({ view, actions }: Props) {
  const { node, context, sample } = view;
  return (
    <>
      {view.perItem === null ? null : (
        <OptionChips options={view.perItem} value={view.list} onChange={actions.changeList} />
      )}
      {view.fields.map((spec) => (
        <StepField
          key={`${node.id}:${spec.key}:${view.list}`}
          spec={spec}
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

/** Um serviço ou o começo: uma aba de cada vez. */
function ActionStep(page: Props) {
  const { state, view, controls } = page;
  return (
    <>
      <OptionChips
        options={view.isTrigger ? TABS.slice(1) : TABS}
        value={state.tab}
        onChange={controls.showTab}
      />
      {state.tab === "settings" ? <Settings {...page} /> : null}
      {state.tab === "input" ? (
        <ItemView page={view.input} empty={NOTHING_ARRIVES} onPage={controls.showItem} />
      ) : null}
      {state.tab === "output" ? (
        <>
          <Text variant="muted">{TEST_NOTE}</Text>
          <ItemView page={view.output} empty="Nada saiu no teste." onPage={controls.showItem} />
        </>
      ) : null}
    </>
  );
}

/** O código numa tela só: o que chegou, o que fazer e como fica. */
function CodeStep(page: Props) {
  const { view, controls, actions } = page;
  const { node } = view;
  if (node.type !== "node") return null;
  return (
    <>
      <Text variant="heading">1. O que chegou</Text>
      <ItemView page={view.input} empty={NOTHING_ARRIVES} onPage={controls.showItem} />
      <Text variant="heading">2. O que fazer com isso</Text>
      <CodeEditor
        key={node.id}
        names={view.codeNames}
        body={node.settings.body}
        onChange={(body) => actions.changeSettings({ ...node.settings, body })}
      />
      <Text variant="heading">3. Como fica</Text>
      <ItemView page={view.output} empty="Nada saiu ainda." onPage={controls.showItem} />
    </>
  );
}

export function FlowStepPage() {
  const page = useFlowStepPage();
  const { state, view, controls, actions } = page;

  return (
    <Screen>
      <Screen.Header
        title={view?.title ?? "Passo"}
        subtitle={view?.service ?? null}
        onBack={controls.goBack}
      >
        {view === null ? null : (
          <Screen.IconButton icon="trash-2" label="Tirar este passo" onPress={actions.remove} />
        )}
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.status === "ready" && view === null ? (
          <EmptyCard title="Este passo não existe mais" hint="Volte para o diagrama." />
        ) : null}
        {view === null ? null : (
          <>
            <Button
              label={state.isRunning ? "Executando…" : "Executar passo"}
              disabled={state.isRunning}
              onPress={() => void actions.execute()}
            />
            {state.errorText === null ? null : <Text variant="danger">{state.errorText}</Text>}
            {view.isCode ? (
              <CodeStep {...page} view={view} />
            ) : (
              <ActionStep {...page} view={view} />
            )}
          </>
        )}
      </Screen.Body>
    </Screen>
  );
}
