import type { HistoryResponse } from "@prumo/shared/schemas/history.schema";
import { type CyclesData, cyclesViewMapper } from "@/app/pages/history/components/cycles-view";
import { type MonthsData, monthsViewMapper } from "@/app/pages/history/components/months-view";
import {
  type TimelineData,
  timelineViewMapper,
} from "@/app/pages/history/components/timeline-view";

export type HistoryPageView = { months: MonthsData; cycles: CyclesData; timeline: TimelineData };

function toView({ today, months, cycles, timeline }: HistoryResponse): HistoryPageView {
  return {
    months: monthsViewMapper.toView(months, today),
    cycles: cyclesViewMapper.toView(cycles, today),
    timeline: timelineViewMapper.toView(timeline, today),
  };
}

export const historyPageMapper = { toView };
