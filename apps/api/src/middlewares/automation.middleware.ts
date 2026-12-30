import { createMiddleware } from "hono/factory";
import type { AutomationService } from "../services/automation.service.ts";
import type { NewsService } from "../services/news.service.ts";

/**
 * Depois de um pedido que muda tarefas, põe os fluxos em dia antes de responder: a próxima leitura do
 * app já vem com o que eles fizeram. Se um fluxo falhar, o pedido continua valendo.
 */
export function runFlowsAfterWriting(
  automationService: AutomationService,
  newsService?: NewsService,
) {
  return createMiddleware(async (context, next) => {
    await next();
    if (context.req.method === "GET" || !context.res.ok) return;
    try {
      await automationService.reactToTasks();
      // Sem esperar: avisar não atrasa a resposta.
      void newsService?.publishAutomations().catch((error) => console.error(error));
    } catch (error) {
      // O que aconteceu continua guardado: a próxima passada tenta de novo.
      console.error(error);
    }
  });
}
