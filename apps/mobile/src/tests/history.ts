/* Histórico de exemplo, como a API o devolve. */

import type { HistoryResponse } from "@prumo/shared/schemas/history.schema";
import { today } from "./freeze-day";

/** A resposta de `GET /history`; sem nada mudado, um histórico vazio. */
export function historyOf(overrides: Partial<HistoryResponse> = {}): HistoryResponse {
  return {
    today,
    months: { results: [], saving: null, overrun: null },
    cycles: { results: [], summary: null, reviews: [], weeklyPlanInCents: 66500 },
    timeline: { events: [], hasMore: false, envelopes: [] },
    ...overrides,
  };
}
