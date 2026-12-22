import type { FlowNoticeListResponse } from "@prumo/shared/schemas/flow.schema";
import type { Notices } from "trama-engine";
import type { FlowNoticeRepository } from "../repositories/flow-notice.repository.ts";

/** Os avisos dos fluxos: a API guarda, e o celular busca, mostra e diz que recebeu. */
export class FlowNoticeService implements Notices {
  private readonly flowNoticeRepository: FlowNoticeRepository;

  constructor(flowNoticeRepository: FlowNoticeRepository) {
    this.flowNoticeRepository = flowNoticeRepository;
  }

  async send({ id, text, at }: { id: string; text: string; at: Date | null }): Promise<boolean> {
    await this.flowNoticeRepository.add({ id, text, showAt: at?.toISOString() ?? null });
    return true;
  }

  async listUndelivered(): Promise<FlowNoticeListResponse> {
    return { notices: await this.flowNoticeRepository.listUndelivered() };
  }

  markDelivered(noticeIds: readonly string[]): Promise<void> {
    return this.flowNoticeRepository.markDelivered(noticeIds);
  }
}
