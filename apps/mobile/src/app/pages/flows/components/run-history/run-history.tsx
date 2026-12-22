import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Notice } from "@/app/components/molecules/notice";
import { Screen } from "@/app/components/molecules/screen";
import { Section } from "@/app/components/molecules/section";
import { RunCard } from "./run-card";
import { useRunHistory } from "./use-run-history";

/** O que os fluxos fizeram, dia por dia, do mais novo para o mais antigo. */
export function RunHistory() {
  const { state, view, actions } = useRunHistory();
  if (state.status !== "ready") return <Screen.Status status={state.status} />;
  if (view.days.length === 0) {
    return (
      <EmptyCard title="Nada rodou ainda" hint="Ligue um fluxo e o que ele fizer fica aqui." />
    );
  }
  return (
    <>
      {view.days.map(({ day, label, runs }) => (
        <Section key={day}>
          <Section.Title title={label} />
          <div className="stack">
            {runs.map((run) => (
              <RunCard key={run.id} run={run} onRetry={() => void actions.retry(run)} />
            ))}
          </div>
        </Section>
      ))}
      <Notice text={view.noticeText} />
    </>
  );
}
