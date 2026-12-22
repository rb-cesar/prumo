/*
 * Os avisos dos fluxos: a API guarda, e o celular busca, mostra e diz que recebeu.
 */

import type { FlowNotice } from "@prumo/shared/schemas/flow.schema";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../infra/api-client";
import { LocalNotifier } from "../infra/notifier/local-notifier";
import { STALE_TIME_IN_MS } from "./_queries.base";
import { flowNoticeKeys } from "./automation-keys";

const localNotifier = new LocalNotifier();
/** Os que já apareceram: se a confirmação à API falhar, não aparecem de novo. */
const shownIds = new Set<string>();

async function show(notice: FlowNotice): Promise<void> {
  if (shownIds.has(notice.id)) return;
  await localNotifier.send(notice);
  shownIds.add(notice.id);
}

/** Entrega o que está esperando. Sem permissão para avisar, tudo continua guardado. */
async function deliverNotices(): Promise<number> {
  const { notices } = await (await apiClient["flow-notices"].$get()).json();
  if (notices.length === 0 || !(await localNotifier.isAllowed())) return 0;
  for (const notice of notices) await show(notice);
  const noticeIds = notices.map(({ id }) => id);
  await apiClient["flow-notices"].delivered.$post({ json: { noticeIds } });
  return notices.length;
}

/** Usado uma vez, na raiz do app: ao abrir, a cada tarefa gravada e de tempos em tempos. */
export function useFlowNoticeQueries(): void {
  useQuery({
    queryKey: flowNoticeKeys.all,
    queryFn: deliverNotices,
    refetchInterval: STALE_TIME_IN_MS,
  });
}
