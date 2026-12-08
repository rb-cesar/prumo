import {
  type EnvelopeRepository,
  SqliteEnvelopeRepository,
} from "../repositories/envelope.repository";
import type { Envelope } from "../schemas/envelope.schema";
import { ServiceBase } from "./_service.base";

/** Os envelopes guardados. */
export class EnvelopeService extends ServiceBase {
  private readonly envelopeRepository: EnvelopeRepository;

  constructor(envelopeRepository: EnvelopeRepository = new SqliteEnvelopeRepository()) {
    super();
    this.envelopeRepository = envelopeRepository;
  }

  list(): Promise<Envelope[]> {
    return this.envelopeRepository.list();
  }
}
