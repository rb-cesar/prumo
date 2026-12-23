// Etapas 1 a 3: preparar as frases.
import { useState } from "react";
import type { DataDto, Phrase } from "../../shared/phrases.ts";
import { Button } from "../components/atoms/button.tsx";
import { Tabs } from "../components/molecules/tabs.tsx";
import { PhraseList } from "../components/organisms/phrase-list.tsx";
import { VariantsPanel } from "../components/organisms/variants-panel.tsx";
import { panelApi } from "../infra/panel-api.ts";
import { USE_LABELS } from "../phrase-texts.ts";

export type Act = (action: () => Promise<unknown>) => Promise<void>;
type StageProps = { data: DataDto; act: Act };

const save = (act: Act) => (phrase: Phrase) => act(() => panelApi.savePhrase(phrase));

export function CollectStage({ data, act }: StageProps) {
  const pending = data.phrases.filter((phrase) => phrase.use === "pendente");
  const bring = () =>
    act(async () => `${(await panelApi.importPhrases()).added} frases novas do chat.`);
  return (
    <>
      <p className="small muted">
        Traga o que você mandou no chat, abra cada frase, corrija o gabarito e escolha o destino.
      </p>
      <div className="actions">
        <Button variant="primary" onClick={bring}>
          Trazer do chat
        </Button>
      </div>
      <PhraseList phrases={pending} onSave={save(act)} />
    </>
  );
}

const DESTINATIONS = ["treino", "prova", "fora"] as const;

export function SplitStage({ data, act }: StageProps) {
  const [shown, setShown] = useState<(typeof DESTINATIONS)[number]>("treino");
  const count = (use: string) => data.phrases.filter((phrase) => phrase.use === use).length;
  return (
    <>
      <p className="small muted">Para mudar o destino de uma frase, abra e escolha de novo.</p>
      <Tabs
        value={shown}
        onChange={setShown}
        options={DESTINATIONS.map((use) => ({
          value: use,
          label: `${USE_LABELS[use]} ${count(use)}`,
        }))}
      />
      <PhraseList phrases={data.phrases.filter((p) => p.use === shown)} onSave={save(act)} />
    </>
  );
}

export function VariantStage({ data, act }: StageProps) {
  return (
    <VariantsPanel
      data={data}
      onByCode={() => act(panelApi.generateByCode)}
      onRewrite={() => act(panelApi.rewriteWithAi)}
      onReview={(discard, approveRest) => act(() => panelApi.reviewVariants(discard, approveRest))}
    />
  );
}
