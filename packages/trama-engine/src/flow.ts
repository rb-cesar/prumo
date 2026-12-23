/* O fluxo: blocos ligados, de cima para baixo. */

import { z } from "zod";
import type { FlowBlockFamily } from "./block.ts";
import { BLOCKS, type FlowBlockDefinition } from "./registry.ts";

/** Por onde o caminho sai do bloco. `yes` e `no` são os dois lados de uma decisão. */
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
}[FlowBlockDefinition["type"]];
export type FlowNodeType = FlowNode["type"];
export type FlowNodeOf<Type extends FlowNodeType> = Extract<FlowNode, { type: Type }>;
export type FlowSettingsOf<Type extends FlowNodeType> = FlowNodeOf<Type>["settings"];

const nodeFieldsSchema = z.object({
  id: z.string(),
  position: z.object({ x: z.number(), y: z.number() }),
  asksFirst: z.boolean(),
  type: z.string(),
  settings: z.unknown(),
});

/** Confere os ajustes pelo formato que o próprio bloco declara. */
const flowNodeSchema = nodeFieldsSchema.transform((node, context): FlowNode => {
  const block = BLOCKS.find((candidate) => candidate.type === node.type);
  const settings = block?.settings.safeParse(node.settings);
  if (settings?.success) return { ...node, settings: settings.data } as FlowNode;
  context.addIssue({
    code: "custom",
    message: settings?.error.issues[0]?.message ?? "unknown-block",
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

/** O bloco registrado com este tipo. */
export function blockOf(type: FlowNodeType): FlowBlockDefinition {
  return BLOCKS.find((block) => block.type === type) as FlowBlockDefinition;
}

export const familyOf = (type: FlowNodeType): FlowBlockFamily => blockOf(type).family;

export function portsOf(type: FlowNodeType): readonly FlowPort[] {
  const block = blockOf(type);
  if (block.family === "output") return [];
  return block.family === "treatment" ? block.ports : ["out"];
}
