import type { TaskEventKind } from "@prumo/shared/schemas/task-event.schema";
import { Icon, type IconName } from "@/app/components/atoms/icon";
import { Section } from "@/app/components/molecules/section";
import { useTaskHistory } from "./use-task-history";

const ICON_BY_KIND: Record<TaskEventKind, IconName> = {
  created: "plus",
  edited: "pencil",
  closed: "check",
  reopened: "undo",
  removed: "undo",
};

/** O que aconteceu com a tarefa. As de antes desta versão não têm registro, e a seção não aparece. */
export function TaskHistory({ taskId, today }: { taskId: string; today: string }) {
  const { view } = useTaskHistory(taskId, today);
  if (view.rows.length === 0) return null;

  return (
    <Section>
      <Section.Title title="O que aconteceu" />
      <ol className="timeline">
        {view.rows.map((row) => (
          <li key={row.key} className="timeline-item">
            <span className="timeline-icon">
              <Icon name={ICON_BY_KIND[row.kind]} size={17} />
            </span>
            <span className="grow small">
              {row.text}
              <span className="tiny block">{row.whenText}</span>
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}
