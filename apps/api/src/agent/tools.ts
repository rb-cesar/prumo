/*
 * O que a Yuna sabe fazer. Cada item diz para que serve, o que recebe e qual service chama. A regra de
 * negócio é do service: aqui só se entregam os dados.
 */

import { milestoneSchema, newMilestoneSchema } from "@prumo/shared/schemas/milestone.schema";
import {
  editTaskRequestSchema,
  newTaskSchema,
  taskSchema,
} from "@prumo/shared/schemas/task.schema";
import { directActionSchema, directGuide, isDeletion } from "trama-engine";
import { z } from "zod";
import { findByPhrase, type Searchable } from "../helpers/find-by-phrase.ts";
import type { DirectActionService } from "../services/direct-action.service.ts";
import type { MilestoneService } from "../services/milestone.service.ts";
import type { PlanBuilderService } from "../services/plan-builder.service.ts";
import type { TaskService } from "../services/task.service.ts";
import type { WritePlan } from "./plan-writer.ts";
import { proposeAutomation } from "./propose-automation.ts";

export type ToolServices = {
  taskService: TaskService;
  milestoneService: MilestoneService;
  planBuilder: PlanBuilderService;
  writePlan: WritePlan;
  directActions: DirectActionService;
};

export type Tool<Input extends z.ZodType = z.ZodType> = {
  description: string;
  input: Input;
  /** Só roda depois do ok da pessoa; a função diz para quais pedidos. */
  needsApproval?: true | ((input: z.output<Input>) => boolean);
  /** `id` é sempre o mesmo para o mesmo pedido: serve de id para o que a tool criar. */
  run(input: z.output<Input>, id: string): Promise<object>;
};

export type Tools = Readonly<Record<string, Tool>>;

/** Confere o tipo da entrada de cada tool, e a lista guarda todas do mesmo jeito. */
const defineTool = <Input extends z.ZodType>(tool: Tool<Input>): Tool => tool as unknown as Tool;

/** O que vai para o modelo tem um teto: cada item custa. */
const MOST_LISTED = 20;

const taskId = z.uuid("task-not-found").describe("O id que veio de list_tasks ou create_task.");
const milestoneId = z
  .uuid("milestone-not-found")
  .describe("O id que veio de list_milestones ou create_milestone.");

const listInput = z.object({
  search: z
    .string()
    .default("")
    .describe('Nome ou parte dele. Também entende "hoje", "amanhã" e "atrasadas".'),
  status: z.enum(["open", "closed", "all"]).default("open"),
});

export function createTools(services: ToolServices): Tools {
  const { taskService, milestoneService, planBuilder, writePlan, directActions } = services;
  const findTask = async (id: string) =>
    (await taskService.list()).tasks.find((task) => task.id === id) ?? null;
  const findMilestone = async (id: string) =>
    (await milestoneService.list()).milestones.find((milestone) => milestone.id === id) ?? null;

  return {
    create_task: defineTool({
      description:
        "Cria uma tarefa (issue), solta ou dentro de um milestone. money é opcional: " +
        "direction expense para pagar, income para receber, amountInCents em centavos (R$ 120 = 12000). " +
        "inCalendar só se a pessoa pedir na agenda; dueTime é a hora do evento.",
      input: newTaskSchema,
      run: async (input, id) => {
        await taskService.create({ ...input, id, closedDate: null }, "chat");
        return { id };
      },
    }),

    list_tasks: defineTool({
      description: "Acha e lista tarefas, com o total a pagar e a receber das que achou.",
      input: listInput,
      run: async ({ search, status }) => {
        const { today, tasks } = await taskService.list();
        const wanted = tasks.filter((task) => status === "all" || task.status === status);
        const searchable = wanted.map(
          (task): Searchable => ({
            type: "task",
            id: task.id,
            title: task.title,
            dueDate: task.dueDate,
            isClosed: task.status === "closed",
            amountInCents: task.money?.amountInCents ?? null,
          }),
        );
        const found =
          search.trim() === ""
            ? wanted
            : findByPhrase(searchable, search, "find", today).flatMap(
                ({ id }) => wanted.find((task) => task.id === id) ?? [],
              );
        const openTotalOf = (direction: "expense" | "income") =>
          found
            .filter((task) => task.status === "open" && task.money?.direction === direction)
            .reduce((total, task) => total + (task.money?.amountInCents ?? 0), 0);
        return {
          count: found.length,
          openExpenseInCents: openTotalOf("expense"),
          openIncomeInCents: openTotalOf("income"),
          tasks: found.slice(0, MOST_LISTED).map((task) => ({
            id: task.id,
            title: task.title,
            status: task.status,
            dueDate: task.dueDate,
            dueTime: task.dueTime,
            milestoneId: task.milestoneId,
            money: task.money && {
              direction: task.money.direction,
              amountInCents: task.money.amountInCents,
            },
          })),
        };
      },
    }),

    edit_task: defineTool({
      description: "Muda uma tarefa. Mande só o que muda.",
      input: z.object({
        taskId,
        ...editTaskRequestSchema.omit({ closedDate: true }).shape,
      }),
      run: async ({ taskId: id, ...changes }) => {
        const before = await findTask(id);
        await taskService.edit(id, changes, "chat");
        // O que havia antes é o que o Desfazer grava de volta.
        return { id, before: before && taskSchema.parse(before) };
      },
    }),

    close_task: defineTool({
      description: "Conclui uma tarefa. Com valor, é marcar como paga ou recebida hoje.",
      input: z.object({ taskId }),
      run: async ({ taskId: id }) => {
        const before = await findTask(id);
        await taskService.changeStatus(id, "closed", "chat");
        return { id, changed: before?.status === "open" };
      },
    }),

    delete_task: defineTool({
      description: "Apaga uma tarefa de vez.",
      input: z.object({ taskId }),
      needsApproval: true,
      run: async ({ taskId: id }) => {
        const task = await findTask(id);
        await taskService.remove(id, "chat");
        return { id, title: task?.title ?? null };
      },
    }),

    propose_automation: defineTool({
      description:
        "Monta uma automação a partir da conversa e mostra o plano para a pessoa decidir; não cria nada. " +
        "Não recebe nada. Se voltar `problems`, pergunte o que falta, curto, e chame de novo.",
      input: z.object({}),
      run: async (_input, id) => {
        const proposed = await proposeAutomation(writePlan, planBuilder);
        if (!("built" in proposed)) return proposed;
        const { plan, built } = proposed;
        return { planId: id, name: plan.name, lines: built.lines, plan };
      },
    }),

    use_service: defineTool({
      description: [
        "Faz agora, uma vez, uma coisa na agenda, no Drive, nas planilhas, no GitHub ou no Gmail.",
        "Se voltar `problems`, pergunte o que falta, curto.",
        directGuide(),
      ].join("\n"),
      input: directActionSchema,
      needsApproval: ({ action }) => isDeletion(action),
      run: (input, id) => directActions.run(input, id),
    }),

    create_milestone: defineTool({
      description: "Cria um milestone: um objetivo que junta tarefas, com prazo opcional.",
      input: newMilestoneSchema,
      run: async (input, id) => {
        await milestoneService.create({ ...input, id }, "chat");
        return { id };
      },
    }),

    list_milestones: defineTool({
      description: "Lista os milestones, com o andamento e o dinheiro de cada um.",
      input: z.object({}),
      run: async () => {
        const { milestones, looseOpenCount } = await milestoneService.list();
        return { looseOpenCount, milestones: milestones.slice(0, MOST_LISTED) };
      },
    }),

    edit_milestone: defineTool({
      description: "Muda o nome ou o prazo de um milestone. Mande só o que muda.",
      input: z.object({
        milestoneId,
        ...milestoneSchema.pick({ title: true, dueDate: true }).partial().shape,
      }),
      run: async ({ milestoneId: id, ...changes }) => {
        const found = await findMilestone(id);
        await milestoneService.edit(id, changes, "chat");
        return { id, before: found && { title: found.title, dueDate: found.dueDate } };
      },
    }),

    close_milestone: defineTool({
      description: "Conclui um milestone. As tarefas dele ficam como estão.",
      input: z.object({ milestoneId }),
      run: async ({ milestoneId: id }) => {
        const before = await findMilestone(id);
        await milestoneService.changeStatus(id, "closed", "chat");
        return { id, changed: before?.closedDate === null };
      },
    }),

    delete_milestone: defineTool({
      description: "Apaga um milestone. As tarefas dele ficam, soltas.",
      input: z.object({ milestoneId }),
      needsApproval: true,
      run: async ({ milestoneId: id }) => {
        const milestone = await findMilestone(id);
        await milestoneService.remove(id, "chat");
        return { id, title: milestone?.title ?? null };
      },
    }),
  };
}
