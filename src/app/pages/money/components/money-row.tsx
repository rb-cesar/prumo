import { Link } from "react-router-dom";
import type { IconName } from "@/app/components/atoms/icon";
import { ListRow } from "@/app/components/molecules/list-row";
import type { MoneyRowView } from "@/app/pages/money/use-money-page";

/** Um valor e a tarefa de onde ele vem. Tocar abre a tarefa. */
export function MoneyRow({ row, icon }: { row: MoneyRowView; icon: IconName }) {
  return (
    <Link className="block" to={`/tasks/${row.taskId}`}>
      <ListRow>
        <ListRow.Icon name={icon} tone={row.amount.isIncome ? "pos" : undefined} />
        <ListRow.Text title={row.title} detail={row.detail} />
        <ListRow.Amount {...row.amount} />
      </ListRow>
    </Link>
  );
}
