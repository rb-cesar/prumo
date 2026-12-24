/*
 * As quatro peças que todo serviço de fora cumpre. O motor guarda os formatos; a chave, a internet e o
 * banco ficam em quem usa o motor.
 *
 * - Conexão: guarda a autorização da conta (`status`).
 * - Escuta: diz o que há de novo e lembra até onde leu (`listen` e `commit`).
 * - Tradução: põe o que veio no formato do motor (`external-event-factory.ts` e a pasta `events/` do plugin).
 * - Ação: a porta que o plugin usa para escrever no serviço (em `ports/`).
 */

import type { ExternalSignal } from "../events/signal.ts";

export type ConnectionStatus = "unavailable" | "disconnected" | "connected" | "expired";

/** O que se leu; `commit` guarda até onde se leu, depois que o motor guardou tudo. */
export type ExternalReading = { signals: ExternalSignal[]; commit(): Promise<void> };

export type ExternalAdapter = {
  service: string;
  status(): Promise<ConnectionStatus>;
  /** Olha só os lugares pedidos: as agendas ou os repositórios que algum fluxo ligado usa. */
  listen(channels: readonly string[]): Promise<ExternalReading>;
  /** Ninguém escuta: esquece até onde leu, para o que passou não voltar como novidade. */
  forget(): Promise<void>;
};
