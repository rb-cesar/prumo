/* O fluxo: blocos ligados, de cima para baixo. */

import { z } from "zod";
import { type FlowBlockDefinition, type FlowNodeType, findBlock } from "../kernel/registry.ts";

/**
 * Por onde o caminho sai do bloco: a saída única ou, na Condição, o "Sim" e o "Não". Cada saída liga
 * em quantos quiser.
 */
export const flowPortSchema = z.enum(["out", "yes", "no"]);

export type FlowPort = z.output<typeof flowPortSchema>;

type NodeFields = {
  id: string;
  position: { x: number; y: number };
  /** Se a saída espera o ok da pessoa antes de agir. */
  asksFirst: boolean;
};

/** Um tipo por bloco registrado: `node.type` diz quais são os ajustes. */
export type FlowNode = {
  [Block in FlowBlockDefinition as Block["type"]]: NodeFields & {
    type: Block["type"];
    settings: z.output<Block["settings"]>;
  };
}[FlowNodeType];
export type { FlowNodeType };
export type FlowNodeOf<Type extends FlowNodeType> = Extract<FlowNode, { type: Type }>;
export type FlowSettingsOf<Type extends FlowNodeType> = FlowNodeOf<Type>["settings"];

const nodeFieldsSchema = z.object({
  id: z.string(),
  position: z.object({ x: z.number(), y: z.number() }),
  asksFirst: z.boolean(),
  type: z.string(),
  settings: z.unknown(),
});

/**
 * O motivo que o bloco deu, como `invalid-time`. Sem um, o desenho está num formato que este lado não
 * conhece: o app e a API são de versões diferentes.
 */
const refusalOf = (message: string | undefined) =>
  message !== undefined && /^[a-z]+(-[a-z]+)+$/.test(message) ? message : "unknown-block";

/** Confere os ajustes pelo formato que o próprio bloco declara. */
const flowNodeSchema = nodeFieldsSchema.transform((node, context): FlowNode => {
  const block = findBlock(node.type);
  const settings = block?.settings.safeParse(node.settings);
  if (settings?.success) return { ...node, settings: settings.data } as FlowNode;
  context.addIssue({
    code: "custom",
    message: refusalOf(settings?.error.issues[0]?.message),
  });
  return z.NEVER;
});

const flowEdgeSchema = z.object({ from: z.string(), port: flowPortSchema, to: z.string() });

export const flowDiagramSchema = z.object({
  nodes: z.array(flowNodeSchema),
  edges: z.array(flowEdgeSchema),
});

export const flowSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, "name-required"),
  diagram: flowDiagramSchema,
  /**
   * Desde quando o fluxo observa (ISO, UTC); `null` é desligado. O horário que já tinha passado
   * quando ele foi ligado não conta.
   */
  activeSince: z.iso.datetime().nullable(),
});

export type FlowEdge = z.output<typeof flowEdgeSchema>;
export type FlowDiagram = z.output<typeof flowDiagramSchema>;
export type Flow = Readonly<z.output<typeof flowSchema>>;
