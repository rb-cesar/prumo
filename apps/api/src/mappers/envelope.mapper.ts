import { type Envelope, envelopeSchema } from "@prumo/shared/schemas/envelope.schema";
import type { EnvelopeModel } from "../models/envelope.model.ts";

/** Só leitura: a API ainda não grava envelopes. */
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
