import { type CycleClosing, cycleClosingSchema } from "@prumo/shared/schemas/cycle.schema";
import { type CycleClosingModel, cycleClosingModel } from "../models/cycle-closing.model.ts";

/** Converte o fechamento da tabela para o código, e o contrário, conferindo o resultado. */
export class CycleClosingMapper {
  fromDatabase(model: CycleClosingModel): CycleClosing {
    return cycleClosingSchema.parse({
      cycleStart: model.cycle_start,
      plannedCount: model.planned_count,
    });
  }

  toDatabase(closing: CycleClosing): CycleClosingModel {
    return cycleClosingModel.parse({
      cycle_start: closing.cycleStart,
      planned_count: closing.plannedCount,
    });
  }
}
