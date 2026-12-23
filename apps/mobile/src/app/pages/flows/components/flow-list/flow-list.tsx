import { Icon } from "@/app/components/atoms/icon";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Notice } from "@/app/components/molecules/notice";
import { CalendarConnection } from "../calendar-connection";
import { FlowCard } from "../flow-card";
import { GitHubConnection } from "../github-connection";
import { useFlowList } from "./use-flow-list";

/** Os fluxos da pessoa e onde se começa um novo. */
export function FlowList() {
  const { view, actions } = useFlowList();
  return (
    <div className="stack">
      <CalendarConnection />
      <GitHubConnection />
      {view.flows.length === 0 ? (
        <EmptyCard
          title="Nenhum fluxo ainda"
          hint="Um fluxo faz algo sozinho quando outra coisa acontece."
        />
      ) : (
        view.flows.map((flow) => (
          <FlowCard key={flow.id} flow={flow} onToggle={() => void actions.toggle(flow)} />
        ))
      )}
      <button
        className="btn btn-primary btn-block"
        type="button"
        onClick={() => void actions.create()}
      >
        <Icon name="plus" />
        Montar um fluxo
      </button>
      <Notice text={view.noticeText} />
    </div>
  );
}
