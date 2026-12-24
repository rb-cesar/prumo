import { createContext, useContext } from "react";
import type { FlowField } from "trama-engine/editor";

export type PluginFormState = {
  /** O que chega do Node anterior. */
  incoming: readonly FlowField[];
  /** Um Node já salvo aponta o que falta; num novo, ainda se está preenchendo. */
  showsMissing: boolean;
};

export const PluginFormContext = createContext<PluginFormState>({
  incoming: [],
  showsMissing: false,
});

export const usePluginForm = () => useContext(PluginFormContext);
