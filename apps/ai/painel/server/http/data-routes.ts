// Rotas das frases e das variantes.
import { z } from "zod";
import { type DataDto, itemSchema, PHRASE_USES } from "../../shared/phrases.ts";
import { ChatSourceError } from "../infra/chat-source.ts";
import type { RouterDependencies } from "./router.ts";

type Answer = { status: number; body: unknown };

const phraseReview = z.object({
  id: z.string(),
  itens: z.array(itemSchema),
  use: z.enum(PHRASE_USES),
});
const variantReview = z.object({ discard: z.array(z.string()), approveRest: z.boolean() });

const ok = (body: unknown = {}): Answer => ({ status: 200, body });
const refused = (error: string, status = 400): Answer => ({ status, body: { error } });

function parseBody<Output>(schema: z.ZodType<Output>, body: string): Output | null {
  try {
    return schema.parse(JSON.parse(body));
  } catch {
    return null;
  }
}

/** `null` quando a rota não é daqui. */
export function createDataRoutes(dependencies: RouterDependencies) {
  const { service, phraseService, phraseRepository, variantService } = dependencies;

  return async (route: string, readBody: () => Promise<string>): Promise<Answer | null> => {
    if (route === "GET /api/dados") {
      return ok({
        phrases: phraseRepository.phrases(),
        variants: phraseRepository.variants(),
        rewrite: variantService.rewriteStatus(),
      } satisfies DataDto);
    }
    if (route === "POST /api/frases/trazer") {
      try {
        return ok({ added: await phraseService.import() });
      } catch (error) {
        if (error instanceof ChatSourceError) return refused(error.message, 502);
        throw error;
      }
    }
    if (route === "POST /api/frases/salvar") {
      const review = parseBody(phraseReview, await readBody());
      if (!review) return refused("Confira os campos da frase.");
      const { id, ...change } = review;
      return phraseService.review(id, change) ? ok() : refused("Frase não encontrada.", 404);
    }
    if (route === "POST /api/variantes/codigo") {
      variantService.generateByCode();
      return ok();
    }
    if (route === "POST /api/variantes/reescrever") {
      if (service.isRunning()) return refused("Espere o run terminar: ele usa a placa.", 409);
      variantService.rewriteWithAi();
      return ok();
    }
    if (route === "POST /api/variantes/revisar") {
      const review = parseBody(variantReview, await readBody());
      if (!review) return refused("Revisão inválida.");
      variantService.review(review.discard, review.approveRest);
      return ok();
    }
    return null;
  };
}
