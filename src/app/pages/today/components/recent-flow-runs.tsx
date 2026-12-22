import { Link } from "react-router-dom";
import { Chip } from "@/app/components/atoms/chip";
import { ListRow } from "@/app/components/molecules/list-row";
import { Section } from "@/app/components/molecules/section";
import type { FlowRunView } from "@/app/shared/flow-run-display";

/** O que os fluxos fizeram hoje. Sem nada, não desenha nada. */
export function RecentFlowRuns({ runs }: { runs: readonly FlowRunView[] }) {
  if (runs.length === 0) return null;
  return (
    <Section>
      <Section.Title title="Aconteceu sozinho">
        <Link className="link" to="/flows?view=runs">
          Ver tudo
        </Link>
      </Section.Title>
      <div className="card flush list">
        {runs.map(({ id, icon, flowName, detail, chip }) => (
          <ListRow key={id}>
            <ListRow.Icon name={icon} />
            <ListRow.Text title={flowName} detail={detail} />
            <Chip {...chip} />
          </ListRow>
        ))}
      </div>
    </Section>
  );
}
