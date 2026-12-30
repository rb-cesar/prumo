import { ListRow } from "@/app/components/molecules/list-row";
import { Section } from "@/app/components/molecules/section";
import type { ActivityView } from "@/app/shared/activity.mapper";

/** O que acabou de acontecer no Prumo, e quem fez. Sem nada, não desenha nada. */
export function RecentActivity({ items }: { items: readonly ActivityView[] }) {
  if (items.length === 0) return null;
  return (
    <Section>
      <Section.Title title="Atividade" />
      <div className="card flush list">
        {items.map(({ id, icon, text, whenText }) => (
          <ListRow key={id}>
            <ListRow.Icon name={icon} />
            <ListRow.Text title={text} detail={whenText} />
          </ListRow>
        ))}
      </div>
    </Section>
  );
}
