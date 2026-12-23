/*
 * O contrato de um bloco. Cada bloco é um arquivo em `blocks/` e se descreve inteiro: que ajustes tem,
 * o que espera receber, que exemplo mostra e o que faz. O executor não conhece nenhum bloco pelo nome.
 */

import type { z } from "zod";
import type { FlowData, FlowField } from "./data.ts";
import type { FlowPort } from "./flow.ts";
import type { FlowTools } from "./ports.ts";
import type { FlowStepFailure } from "./run.ts";

/** Algo que aconteceu fora do motor e pode começar um fluxo. */
export type FlowSignal =
  | {
      kind: "task";
      change: "created" | "closed";
      /** Diferente para cada acontecimento: o mesmo sinal nunca começa duas execuções. */
      key: string;
      task: { id: string; milestoneId: string | null; data: FlowData };
    }
  | { kind: "tick"; now: Date; timeZone?: string };

/** O começo de uma execução, dito por um bloco de entrada. */
export type FlowStart = { key: string; taskId: string | null; data: FlowData };

export type BlockResult =
  | { kind: "continue"; port: FlowPort; output: FlowData }
  | { kind: "wait"; until: Date }
  | { kind: "fail"; reason: FlowStepFailure; detail: string | null };

export type BlockRun<Settings> = {
  settings: Settings;
  input: FlowData;
  /** O passo que está sendo dado; serve de id para o que o bloco criar. */
  stepId: string;
  /** A tarefa que começou o fluxo; `null` quando foi o relógio. */
  taskId: string | null;
  /** O passo já esperou e está sendo retomado. */
  isResuming: boolean;
  argumentNames: readonly string[];
  tools: FlowTools;
};

type BlockBase<Type extends string, Schema extends z.ZodType> = {
  type: Type;
  settings: Schema;
  /** Como o bloco nasce no diagrama. */
  initialSettings: z.output<Schema>;
};

/** Começa o fluxo. */
export type InputBlock<Type extends string, Schema extends z.ZodType> = BlockBase<Type, Schema> & {
  family: "input";
  /** Os dados de exemplo que o editor usa no lugar dos de verdade. */
  sample: FlowData;
  /** Se quem começa é uma tarefa. */
  bringsTask: boolean;
  /** O começo que este sinal provoca; `null` se o sinal não é com ele. */
  start(signal: FlowSignal, settings: z.output<Schema>, activeSince: Date): FlowStart | null;
};

/** O que tratamento e saída têm em comum: recebem dados e fazem alguma coisa. */
type WorkingBlock<Type extends string, Schema extends z.ZodType> = BlockBase<Type, Schema> & {
  /** Os dados que precisa receber. */
  needs(settings: z.output<Schema>): readonly FlowField[];
  run(context: BlockRun<z.output<Schema>>): Promise<BlockResult>;
};

/** Fica no meio: escolhe o caminho, segura o fluxo ou transforma os dados. */
export type TreatmentBlock<Type extends string, Schema extends z.ZodType> = WorkingBlock<
  Type,
  Schema
> & {
  family: "treatment";
  ports: readonly FlowPort[];
  /** Só para quem transforma os dados: o que sai do exemplo, ou `null` se ainda não funciona. */
  sampleOutput?(settings: z.output<Schema>): FlowData | null;
};

/** Termina o caminho. */
export type OutputBlock<Type extends string, Schema extends z.ZodType> = WorkingBlock<
  Type,
  Schema
> & {
  family: "output";
  /** Se só funciona quando uma tarefa começou o fluxo. */
  needsTask: boolean;
  /** Se mexe em dinheiro: depois de um script, pede sempre o ok da pessoa. */
  touchesMoney(settings: z.output<Schema>): boolean;
  /** Se falta escrever alguma coisa nos ajustes. */
  isMissingText(settings: z.output<Schema>): boolean;
};

export type FlowBlockFamily = "input" | "treatment" | "output";

/* Só ajudam o TypeScript a deduzir os ajustes de cada bloco. */
export const defineInput = <const Type extends string, Schema extends z.ZodType>(
  block: InputBlock<Type, Schema>,
) => block;
export const defineTreatment = <const Type extends string, Schema extends z.ZodType>(
  block: TreatmentBlock<Type, Schema>,
) => block;
export const defineOutput = <const Type extends string, Schema extends z.ZodType>(
  block: OutputBlock<Type, Schema>,
) => block;

/** O fim de um caminho: os dados seguem como chegaram, para aparecer no histórico. */
export const finished = (output: FlowData): BlockResult => ({
  kind: "continue",
  port: "out",
  output,
});

export const failed = (reason: FlowStepFailure, detail: string | null = null): BlockResult => ({
  kind: "fail",
  reason,
  detail,
});
