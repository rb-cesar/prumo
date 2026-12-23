/* Como uma linha da Atividade aparece: o ícone, a frase e quando foi. */

import { describeDay } from "@prumo/shared/helpers/day-labels";
import type { ActivityItem } from "@prumo/shared/schemas/activity.schema";
import type { IconName } from "@/app/components/atoms/icon";
import { localDayOf, localTimeOf } from "@/helpers/local-moment";

export type ActivityView = { id: string; icon: IconName; text: string; whenText: string };

/** O chat e os fluxos têm ícone próprio; o que a pessoa fez mostra em quê. */
function iconOf({ actor, subjectKind }: ActivityItem): IconName {
  if (actor === "chat") return "chat";
  if (actor === "flow") return "flows";
  return subjectKind === "task" ? "tasks" : "flag";
}

/** "16:02" hoje; nos outros dias, "Ontem, 16:02". */
function whenOf({ at }: ActivityItem, today: string): string {
  const day = localDayOf(at);
  return day === today ? localTimeOf(at) : `${describeDay(day, today)}, ${localTimeOf(at)}`;
}

function toView(item: ActivityItem, today: string): ActivityView {
  return { id: item.id, icon: iconOf(item), text: item.text, whenText: whenOf(item, today) };
}

export const activityMapper = { toView };
