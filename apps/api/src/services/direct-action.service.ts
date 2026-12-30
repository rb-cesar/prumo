import {
  buildAction,
  type DirectAction,
  type FlowPlanDirectory,
  runAction,
  type ServiceTools,
} from "trama-engine";

/** O que a IA precisa saber para não inventar o motivo de uma falha. */
const EXPLANATIONS: Partial<Record<string, string>> = {
  "email-not-allowed":
    "O Google recusou o acesso ao Gmail: a Gmail API não está ativada no projeto do Google Cloud, ou a permissão de ler e-mails não foi marcada ao conectar em Integrações.",
  "email-not-connected": "O Google não está conectado: conecte em Integrações.",
};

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
    // Só o nome da ação e o motivo: nada da conversa nem do conteúdo.
    console.log({ action: request.action, result: outcome.ok ? "ok" : outcome.reason });
    if (!outcome.ok) {
      return { error: outcome.reason, detail: EXPLANATIONS[outcome.reason] ?? outcome.detail };
    }
    return { action: request.action, result: outcome.data };
  }
}
