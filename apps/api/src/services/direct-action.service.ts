import {
  buildAction,
  type DirectAction,
  type FlowPlanDirectory,
  runAction,
  type ServiceTools,
} from "trama-engine";

type DirectorySource = { directory(): Promise<FlowPlanDirectory> };

/** Faz na hora o que a pessoa pediu num serviço de fora: confere como num plano e roda uma vez. */
export class DirectActionService {
  private readonly source: DirectorySource;
  private readonly tools: ServiceTools;

  constructor(source: DirectorySource, tools: ServiceTools) {
    this.source = source;
    this.tools = tools;
  }

  /** `id` é sempre o mesmo para o mesmo pedido: repetir não escreve de novo. */
  async run(request: DirectAction, id: string): Promise<object> {
    const built = buildAction(request, await this.source.directory());
    if (!built.ok) return { problems: built.problems };
    const outcome = await runAction(built.node, this.tools, id);
    if (!outcome.ok) return { error: outcome.reason, detail: outcome.detail };
    return { action: request.action, result: outcome.data };
  }
}
