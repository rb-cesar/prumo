import type { Outcome } from "@/helpers/handle-error";
import { failureMapper } from "./failure.mapper";

type Closable = {
  close: (id: string) => Promise<Outcome<unknown, string>>;
  reopen: (id: string) => Promise<Outcome<unknown, string>>;
};

/**
 * Concluir é um toque só; outro toque reabre. Serve para tarefa e para milestone. Devolve a frase do
 * erro, ou `null`.
 */
export async function toggleClosed(
  { close, reopen }: Closable,
  id: string,
  isClosed: boolean,
): Promise<string | null> {
  const outcome = await (isClosed ? reopen(id) : close(id));
  return outcome.ok ? null : failureMapper.toText(outcome.reason);
}
