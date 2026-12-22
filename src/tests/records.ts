/* Monta, grava e lê registros no banco de teste, pelos mesmos repositórios do app. */

import { onTestFinished, vi } from "vitest";
import type { SqlCommand } from "@/infra/database/sql-database";
import { SqliteChatRequestRepository } from "@/repositories/chat-request.repository";
import { SqliteMilestoneRepository } from "@/repositories/milestone.repository";
import { SqliteOpeningBalanceRepository } from "@/repositories/opening-balance.repository";
import { SqliteTaskRepository } from "@/repositories/task.repository";
import { type Milestone, newMilestoneSchema } from "@/schemas/milestone.schema";
import { type NewTaskInput, newTaskSchema, type Task } from "@/schemas/task.schema";
import { testAppDatabase } from "./test-app-database";

/** Uma tarefa aberta e solta; com `closedDate`, já nasce fechada. */
export function makeTask({ closedDate = null, ...fields }: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({
    id: "task-1",
    title: fields.id ?? "Pagar conta de luz",
    status: closedDate === null ? "open" : "closed",
    closedDate,
    ...fields,
  });
}

export function makeMilestone(fields: Partial<Milestone> = {}): Milestone {
  return newMilestoneSchema.parse({ id: "room", title: "Reforma do quarto", ...fields });
}

export const expenseOf = (amountInCents: number, envelopeId: string | null = null) =>
  ({ amountInCents, direction: "expense", envelopeId }) as const;

export const incomeOf = (amountInCents: number) =>
  ({ amountInCents, direction: "income", envelopeId: null }) as const;

export async function seedTasks(tasks: readonly Task[]): Promise<void> {
  await new SqliteTaskRepository().record(
    tasks.map((task) => ({ task, kinds: ["created"], origin: "person" })),
  );
}

export async function seedMilestones(milestones: readonly Milestone[]): Promise<void> {
  const repository = new SqliteMilestoneRepository();
  for (const milestone of milestones) await repository.save(milestone);
}

export async function seedOpeningBalance(amountInCents: number): Promise<void> {
  await new SqliteOpeningBalanceRepository().save(amountInCents);
}

export const savedOpeningBalance = () => new SqliteOpeningBalanceRepository().get();

export const savedTasks = () => new SqliteTaskRepository().list();

export const savedMilestones = () => new SqliteMilestoneRepository().list();

export const savedChatRequests = () => new SqliteChatRequestRepository().list();

/** Faz falhar toda gravação numa tabela, até o fim do teste. */
export function breakWrites(table: "tasks" | "chat_requests"): void {
  const run = testAppDatabase.run.bind(testAppDatabase);
  const runAll = testAppDatabase.runAll.bind(testAppDatabase);
  const writesToTable = new RegExp(`(INTO|UPDATE) ${table}\\b`);
  const refuse = (sql: string) => {
    if (writesToTable.test(sql)) throw new Error("banco indisponível");
  };
  const runSpy = vi.spyOn(testAppDatabase, "run").mockImplementation(async (sql, parameters) => {
    refuse(sql);
    await run(sql, parameters);
  });
  const runAllSpy = vi
    .spyOn(testAppDatabase, "runAll")
    .mockImplementation(async (commands: readonly SqlCommand[]) => {
      for (const { sql } of commands) refuse(sql);
      await runAll(commands);
    });
  onTestFinished(() => {
    runSpy.mockRestore();
    runAllSpy.mockRestore();
  });
}
