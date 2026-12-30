/*
 * O contrato de um bloco. Cada bloco é um arquivo em `plugins/` e se descreve inteiro: que ajustes tem,
 * o que espera receber, que exemplo mostra e o que faz. O executor não conhece nenhum bloco pelo nome.
 */

import type { z } from "zod";
import type { FlowSignal } from "../events/signal.ts";
import type { FlowData, FlowField } from "../model/data.ts";
import type { FlowPort } from "../model/flow.ts";
import type { FlowStepFailure } from "../model/run.ts";
import type { FlowTools } from "../ports/flow-tools.ts";
import type { ActionDescription } from "./description.ts";

/** O começo de uma execução, dito por um bloco de entrada. */
export type FlowStart = { key: string; taskId: string | null; data: FlowData };

/** Um lugar de um serviço de fora: a agenda, o repositório. */
export type ListenedChannel = { service: string; channel: string };

export type BlockResult =
  /** `output` é `null` quando o caminho para ali, sem erro. */
  | { kind: "continue"; port: FlowPort; output: FlowData | null }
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
  /** Se nasce pedindo o ok da pessoa; ela pode desligar. */
  initialAsksFirst?: boolean;
  /** O que o editor oferece deste bloco; sem isto, ele não aparece para escolher. */
  actions?: readonly ActionDescription[];
};

/** Começa o fluxo. */
export type InputBlock<Type extends string, Schema extends z.ZodType> = BlockBase<Type, Schema> & {
  family: "input";
  /** Os dados de exemplo que o editor usa no lugar dos de verdade. */
  sample: FlowData;
  /** O exemplo tirado dos ajustes, quando eles dizem o que vai chegar de verdade. */
  sampleFrom?(settings: z.output<Schema>): FlowData | null | undefined;
  /** Para quem precisa buscar os dados depois de começar; roda como o primeiro passo. */
  load?(context: BlockRun<z.output<Schema>>): Promise<BlockResult>;
  /**
   * Para quem não depende de um acontecimento: o que sai quando a pessoa roda o fluxo na hora. Sem
   * ele, o Trigger só começa quando a coisa acontece.
   */
  startsNow?(settings: z.output<Schema>, now: Date, timeZone?: string): FlowData;
  /** Se quem começa é uma tarefa. */
  bringsTask: boolean;
  /** Se falta escolher alguma coisa nos ajustes. */
  isIncomplete?(settings: z.output<Schema>): boolean;
  /** Só nos plugins externos: o que precisa ser escutado; `null` enquanto falta escolher. */
  listensTo?(settings: z.output<Schema>): ListenedChannel | null;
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
  /** Se falta escrever alguma coisa nos ajustes. */
  isIncomplete?(settings: z.output<Schema>): boolean;
  /** Só para quem trata sem código: o mesmo que `run` faz, sem esperar, para o teste do fluxo. */
  apply?(settings: z.output<Schema>, input: FlowData): BlockResult;
  /** No editor, o exemplo passa sem `apply`: filtrar os exemplos esconderia as colunas da lista. */
  keepsSample?: boolean;
  /** Só para quem transforma os dados: o que sai do exemplo, ou `null` se ainda não funciona. */
  sampleOutput?(settings: z.output<Schema>): FlowData | null;
};

/** Um campo que a Action acrescenta ao que recebeu, com um exemplo vazio do formato. */
export type DeliveredField = FlowField & { example: FlowData[string] };

/** Faz alguma coisa num serviço e passa adiante o que recebeu, mais o resultado. */
export type OutputBlock<Type extends string, Schema extends z.ZodType> = WorkingBlock<
  Type,
  Schema
> & {
  family: "output";
  /** Age num serviço de fora: dá para pedir na hora, sem automação. */
  isOutside?: true;
  /** Se só lê: o teste do fluxo pode rodá-la de verdade, porque não muda nada. */
  reads?(settings: z.output<Schema>): boolean;
  /** Os campos que acrescenta, para quem vem depois saber o que chega. */
  delivers?(settings: z.output<Schema>): readonly DeliveredField[];
  /** Se só funciona quando uma tarefa começou o fluxo. */
  needsTask: boolean | ((settings: z.output<Schema>) => boolean);
  /** Se mexe em dinheiro: pede sempre o ok da pessoa. */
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

/** Deu certo: os dados seguem para o que estiver ligado depois. */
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
