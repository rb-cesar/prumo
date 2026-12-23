import { type ReactNode, useState } from "react";
import type { RunKind } from "../shared/run.ts";
import { Stage } from "./components/molecules/stage.tsx";
import { useData } from "./hooks/use-data.ts";
import { usePanel } from "./hooks/use-panel.ts";
import { panelApi } from "./infra/panel-api.ts";
import { CollectStage, SplitStage, VariantStage } from "./stages/phrase-stages.tsx";
import { ExamStage, RehearsalStage, TrainingStage, ValidationStage } from "./stages/run-stages.tsx";
import { STAGES, type StageId } from "./stages/stage-texts.ts";

const REHEARSALS: readonly RunKind[] = ["ensaio", "ensaio-longo"];
const TRAININGS: readonly RunKind[] = ["treino"];

export function App() {
  const [open, setOpen] = useState<StageId | null>("coletar");
  const { data, message, act } = useData(panelApi);
  const panel = usePanel(panelApi, open === "ensaio" ? REHEARSALS : TRAININGS);
  const runs = panel.panel?.runs ?? [];
  const count = (use: string) => data?.phrases.filter((phrase) => phrase.use === use).length ?? 0;
  const approved = data?.variants.filter((variant) => variant.status === "aprovada").length ?? 0;

  const content: Record<StageId, { badge?: string; body: ReactNode }> = {
    coletar: {
      badge: `${count("pendente")} a conferir`,
      body: data && <CollectStage data={data} act={act} />,
    },
    separar: {
      badge: `${count("treino")} treino · ${count("prova")} prova`,
      body: data && <SplitStage data={data} act={act} />,
    },
    variantes: {
      badge: `${approved} prontas`,
      body: data && <VariantStage data={data} act={act} />,
    },
    ensaio: { body: <RehearsalStage panel={panel} /> },
    treino: {
      ...(panel.runningRun?.kind === "treino" && { badge: "Rodando" }),
      body: <TrainingStage panel={panel} />,
    },
    validacao: { body: <ValidationStage runs={runs} /> },
    prova: {
      body: <ExamStage current={panel.panel?.currentModelScore ?? null} runs={runs} />,
    },
    publicar: { body: null },
  };

  return (
    <main className="panel">
      <h1 className="app-title">Treino da IA</h1>
      <p className="small muted">
        Fine-tuning é ensinar um modelo que já existe a fazer melhor a sua tarefa. São 8 etapas.
      </p>
      {(Object.keys(STAGES) as StageId[]).map((id, index) => {
        const { title, summary, terms } = STAGES[id];
        const { badge, body } = content[id];
        const notice = id === "ensaio" || id === "treino" ? panel.error : message;
        return (
          <Stage
            key={id}
            number={index + 1}
            title={title}
            summary={summary}
            {...(badge && { badge })}
            open={open === id}
            onToggle={() => setOpen(open === id ? null : id)}
          >
            {notice ? (
              <p className="chip stage-notice" data-tone="near" role="alert">
                {notice}
              </p>
            ) : null}
            {body}
            <Stage.Details terms={terms} />
          </Stage>
        );
      })}
    </main>
  );
}
