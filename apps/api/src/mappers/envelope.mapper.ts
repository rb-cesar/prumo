import { type Envelope, envelopeSchema } from "@prumo/shared/schemas/envelope.schema";
import type { EnvelopeModel } from "../models/envelope.model.ts";

/** Converte o envelope da tabela para o código, conferindo o resultado. A API ainda não os grava. */
export class EnvelopeMapper {
  fromDatabase(model: EnvelopeModel): Envelope {
    return envelopeSchema.parse({
      id: model.id,
      name: model.name,
      budgetInCents: model.budget_in_cents,
      isFixed: model.is_fixed,
    });
  }
}
