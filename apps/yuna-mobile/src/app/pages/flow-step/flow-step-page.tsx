import { Glyph } from "@/app/components/atoms/glyph";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { RemoveButton } from "@/app/components/molecules/remove-button";
import { Screen } from "@/app/components/molecules/screen";
import { DataItems } from "./components/data-items";
import { StepSettings, type ViewPage } from "./components/step-settings";
import { StepTabs } from "./components/step-tabs";
import { useFlowStepPage } from "./use-flow-step-page";

const arrivedText = (count: number) => (count === 1 ? "1 item chegou" : `${count} itens chegaram`);
const leftText = (count: number) => (count === 1 ? "1 item" : `${count} itens`);

/** Um passo por dentro: o que chegou, o que fazer e o que sai. */
function Step(page: ViewPage) {
  const { state, view, controls } = page;
  return (
    <>
      <StepTabs
        tabs={view.isTrigger ? ["settings", "output"] : ["input", "settings", "output"]}
        chosen={state.tab}
        onChoose={controls.showTab}
      />
      {state.errorText === null ? null : <Text variant="danger">{state.errorText}</Text>}
      {state.tab === "settings" ? <StepSettings {...page} /> : null}
      {state.tab === "input" ? (
        <>
          {view.input.length > 0 ? (
            <Text variant="muted">{arrivedText(view.input.length)}</Text>
          ) : null}
          <DataItems items={view.input} empty="Nada chegou até aqui no teste." />
        </>
      ) : null}
      {state.tab === "output" ? (
        <>
          {view.output.length > 0 ? (
            <Text variant="muted">{leftText(view.output.length)} · teste, nada é gravado</Text>
          ) : null}
          <DataItems
            items={view.output}
            empty="Ainda não rodou. Toque em “Executar passo” para ver a saída."
          />
        </>
      ) : null}
    </>
  );
}

export function FlowStepPage() {
  const page = useFlowStepPage();
  const { state, view, controls, actions } = page;

  return (
    <Screen>
      <Screen.Header
        isCompact
        title={view?.title ?? "Passo"}
        subtitle={view?.service ?? null}
        leading={view?.look ? <Glyph {...view.look} size={28} /> : null}
        onBack={controls.goBack}
      >
        {view === null ? null : (
          <Touchable
            wave="on-accent"
            accessibilityRole="button"
            disabled={state.isRunning}
            onPress={() => void actions.execute()}
            className="min-h-10 justify-center rounded-full bg-accent px-3.5"
          >
            <Text variant="strong" className="text-on-accent">
              {state.isRunning ? "Executando…" : "Executar passo"}
            </Text>
          </Touchable>
        )}
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.status === "ready" && view === null ? (
          <EmptyCard title="Este passo não existe mais" hint="Volte para o diagrama." />
        ) : null}
        {view === null ? null : (
          <>
            <Step {...page} view={view} />
            <RemoveButton label="Excluir card" onConfirm={() => void actions.remove()} />
          </>
        )}
      </Screen.Body>
    </Screen>
  );
}
