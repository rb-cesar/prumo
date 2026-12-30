import type { NoticeItem } from "@prumo/shared/schemas/chat-notice.schema";
import { handleError } from "../helpers/handle-error";
import { yunaNotices } from "../infra/yuna-client";

/** Manda um aviso para a conversa; `false` sem rede. */
export async function postNotices(items: NoticeItem[]): Promise<boolean> {
  return (await handleError(() => yunaNotices.post(items))).ok;
}
