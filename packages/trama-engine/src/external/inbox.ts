/*
 * A caixa de entrada: descarta o que veio repetido na mesma leitura e entrega ao motor. Entre uma leitura
 * e outra, quem impede a repetição é a chave do sinal, que faz parte do id da execução.
 */

import type { ExternalSignal } from "../events/signal.ts";

type SignalReceiver = { receive(signal: ExternalSignal): Promise<unknown> };

export async function deliverExternalSignals(
  receiver: SignalReceiver,
  signals: readonly ExternalSignal[],
): Promise<void> {
  const unique = new Map(
    signals.map((signal) => [
      JSON.stringify([signal.service, signal.type, signal.channel, signal.key]),
      signal,
    ]),
  );
  for (const signal of unique.values()) await receiver.receive(signal);
}
