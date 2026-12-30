import { Platform } from "react-native";

/** A fonte de largura fixa do aparelho, para o que é dado ou código. */
export const MONO = { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" };
