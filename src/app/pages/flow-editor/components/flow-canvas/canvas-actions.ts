import { createContext, useContext } from "react";
import type { FlowEdge, FlowPort } from "@/controllers/flow.controller";

/** O que se toca dentro do diagrama. O React Flow desenha os blocos, e por isso chega por contexto. */
export type CanvasActions = {
  tapPort: (nodeId: string, port: FlowPort) => void;
  insertInEdge: (edge: FlowEdge) => void;
  removeEdge: (edge: FlowEdge) => void;
};

const CanvasActionsContext = createContext<CanvasActions | null>(null);

export const CanvasActionsProvider = CanvasActionsContext.Provider;

export function useCanvasActions(): CanvasActions {
  const actions = useContext(CanvasActionsContext);
  if (actions === null) throw new Error("Só funciona dentro do FlowCanvas.");
  return actions;
}
