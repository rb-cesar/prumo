export type ScreenStatus = "loading" | "error" | "ready";

/** A situação de uma tela que lê de mais de um lugar: só está pronta quando todos estão. */
export function joinedStatus(...statuses: ScreenStatus[]): ScreenStatus {
  if (statuses.includes("loading")) return "loading";
  return statuses.includes("error") ? "error" : "ready";
}
