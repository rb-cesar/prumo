import {
  type OpeningBalanceRepository,
  SqliteOpeningBalanceRepository,
} from "../repositories/opening-balance.repository";
import { openingBalanceSchema } from "../schemas/opening-balance.schema";
import { ServiceBase } from "./_service.base";

/** O saldo inicial da conta (BR-F05). */
export class OpeningBalanceService extends ServiceBase {
  private readonly openingBalanceRepository: OpeningBalanceRepository;

  constructor(
    openingBalanceRepository: OpeningBalanceRepository = new SqliteOpeningBalanceRepository(),
  ) {
    super();
    this.openingBalanceRepository = openingBalanceRepository;
  }

  /** Em centavos; `null` enquanto a pessoa ainda não informou. */
  get(): Promise<number | null> {
    return this.openingBalanceRepository.get();
  }

  async save(amountInCents: number): Promise<void> {
    await this.openingBalanceRepository.save(this.parse(openingBalanceSchema, amountInCents));
  }
}
