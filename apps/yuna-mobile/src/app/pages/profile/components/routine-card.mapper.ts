import type { RoutineItemName, RoutineResponse } from "@prumo/shared/schemas/routine.schema";

const ITEMS: Record<RoutineItemName, string> = {
  agenda: "a agenda",
  automations: "as automações",
  emails: "os e-mails",
  tasks: "os prazos",
};

const twoDigits = (part: number) => String(part).padStart(2, "0");

/** Quando foi a última rodada e o que não deu certo nela. */
export function lastRunText(report: RoutineResponse["lastReport"]): string {
  if (report === null) return "Ainda não rodou.";
  const at = new Date(report.ranAt);
  const when = `Última rodada: ${twoDigits(at.getDate())}/${twoDigits(at.getMonth() + 1)} às ${twoDigits(at.getHours())}:${twoDigits(at.getMinutes())}.`;
  if (report.failed.length === 0) return when;
  const failed = report.failed.map((item) => ITEMS[item]).join(", ");
  return `${when} Não deu certo com ${failed}; tenta de novo na próxima.`;
}
