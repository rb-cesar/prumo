/*
 * O registro: recebe a lista dos plugins e responde sobre um bloco pelo tipo. É o único arquivo de
 * fora de `plugins/` que importa de lá, e só a lista: o núcleo não conhece nenhum bloco pelo nome.
 */

import type { FlowPort } from "../model/flow.ts";
import { BLOCKS } from "../plugins/index.ts";
import type { FlowBlockFamily } from "./block.ts";

export type FlowBlockDefinition = (typeof BLOCKS)[number];
export type FlowNodeType = FlowBlockDefinition["type"];

export const registeredBlocks: readonly FlowBlockDefinition[] = BLOCKS;

/** O bloco registrado com este tipo; `undefined` se não há. */
export const findBlock = (type: string) => registeredBlocks.find((block) => block.type === type);

/** O bloco de um tipo que se sabe registrado. */
export const blockOf = (type: FlowNodeType) => findBlock(type) as FlowBlockDefinition;

export const familyOf = (type: FlowNodeType): FlowBlockFamily => blockOf(type).family;

export function portsOf(type: FlowNodeType): readonly FlowPort[] {
  const block = blockOf(type);
  if (block.family === "output") return [];
  return block.family === "treatment" ? block.ports : ["out"];
}
