import { ListRow } from "@/app/components/molecules/list-row";
import { Notice } from "@/app/components/molecules/notice";
import { Section } from "@/app/components/molecules/section";
import { usePendingApprovals } from "./use-pending-approvals";

/** O que os fluxos querem fazer e só fazem com o ok da pessoa. Sem pedidos, não desenha nada. */
export function PendingApprovals() {
  const { view, actions } = usePendingApprovals();
  const { approvals } = view;
  return (
    <>
      {approvals.length === 0 ? null : (
        <Section>
          <Section.Title title="Pede seu ok">
            <Section.Count value={approvals.length} />
          </Section.Title>
          <div className="stack">
            {approvals.map(({ stepId, icon, request, flowName, startedText }) => (
              <article key={stepId} className="card">
                <ListRow>
                  <ListRow.Icon name={icon} />
                  <ListRow.Text title={request} detail={`${flowName}, ${startedText}`} />
                </ListRow>
                <div className="row">
                  <button
                    className="btn btn-primary grow"
                    type="button"
                    onClick={() => void actions.approve(stepId)}
                  >
                    Pode fazer
                  </button>
                  <button
                    className="btn btn-secondary grow"
                    type="button"
                    onClick={() => void actions.refuse(stepId)}
                  >
                    Não fazer
                  </button>
                </div>
              </article>
            ))}
          </div>
        </Section>
      )}
      <Notice text={view.noticeText} />
    </>
  );
}
