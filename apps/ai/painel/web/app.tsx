import { useState } from "react";
import { Tabs } from "./components/molecules/tabs.tsx";
import { PhrasesTab } from "./components/organisms/phrases-tab.tsx";
import { RunsTab } from "./components/organisms/runs-tab.tsx";
import { VariantsTab } from "./components/organisms/variants-tab.tsx";
import { useData } from "./hooks/use-data.ts";
import { panelApi } from "./infra/panel-api.ts";

const TABS = [
  { value: "frases", label: "1. Frases" },
  { value: "variantes", label: "2. Variantes" },
  { value: "treinos", label: "3. Treinos" },
] as const;

export function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]["value"]>("frases");
  const { data, message, act } = useData(panelApi);
  return (
    <main className="panel">
      <h1 className="app-title">Treino da IA</h1>
      <Tabs options={[...TABS]} value={tab} onChange={setTab} />
      {message && tab !== "treinos" ? (
        <p className="chip" data-tone="near" role="alert">
          {message}
        </p>
      ) : null}
      {tab === "frases" && data ? (
        <PhrasesTab
          phrases={data.phrases}
          onImport={() =>
            act(async () => `${(await panelApi.importPhrases()).added} frases novas do chat.`)
          }
          onSave={(phrase) => act(() => panelApi.savePhrase(phrase))}
        />
      ) : null}
      {tab === "variantes" && data ? (
        <VariantsTab
          data={data}
          onByCode={() => act(panelApi.generateByCode)}
          onRewrite={() => act(panelApi.rewriteWithAi)}
          onReview={(discard, approveRest) =>
            act(() => panelApi.reviewVariants(discard, approveRest))
          }
        />
      ) : null}
      {tab === "treinos" ? <RunsTab /> : null}
    </main>
  );
}
