/* Só escuta o que é usado: lê nos fluxos ligados quais lugares de cada serviço precisam ser olhados. */

import type { ListenedChannel } from "../kernel/block.ts";
import { blockOf } from "../kernel/registry.ts";
import { problemOf } from "../model/diagram.ts";
import type { Flow, FlowNode } from "../model/flow.ts";

function listenedBy(node: FlowNode): ListenedChannel | null {
  const block = blockOf(node.type);
  if (block.family !== "input" || !("listensTo" in block)) return null;
  // Os ajustes são do próprio bloco: o tipo do nó garante, mas o TypeScript não liga os dois.
  return (block.listensTo as (settings: unknown) => ListenedChannel | null)(node.settings);
}

/** Os lugares de cada serviço. Um serviço que não aparece aqui não precisa ser perguntado. */
export function listenedChannels(flows: readonly Flow[]): Map<string, string[]> {
  const channels = new Map<string, Set<string>>();
  const running = flows.filter(
    (flow) => flow.activeSince !== null && problemOf(flow.diagram) === null,
  );
  for (const node of running.flatMap((flow) => flow.diagram.nodes)) {
    const listened = listenedBy(node);
    if (listened === null) continue;
    const ofService = channels.get(listened.service) ?? new Set<string>();
    channels.set(listened.service, ofService.add(listened.channel));
  }
  return new Map([...channels].map(([service, ofService]) => [service, [...ofService]]));
}
