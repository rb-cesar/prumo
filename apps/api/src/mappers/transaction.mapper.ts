import { type Transaction, transactionSchema } from "@prumo/shared/schemas/transaction.schema";
import { type TransactionModel, transactionModel } from "../models/transaction.model.ts";

/** Converte o lançamento da tabela para o código, e o contrário, conferindo o resultado. */
export class TransactionMapper {
  fromDatabase(model: TransactionModel): Transaction {
    return transactionSchema.parse({
      id: model.id,
      kind: model.kind,
      description: model.description,
      amountInCents: model.amount_in_cents,
      date: model.date,
      envelopeId: model.envelope_id,
      goalId: model.goal_id,
      taskId: model.task_id,
    });
  }

  toDatabase(transaction: Transaction): TransactionModel {
    return transactionModel.parse({
      id: transaction.id,
      kind: transaction.kind,
      description: transaction.description,
      amount_in_cents: transaction.amountInCents,
      date: transaction.date,
      envelope_id: transaction.envelopeId,
      goal_id: transaction.goalId,
      task_id: transaction.taskId,
    });
  }
}
