/** Quem fez: a pessoa na tela, o chat ou um fluxo. */
export const eventActors = ["person", "chat", "flow", "calendar"] as const;

export type EventActor = (typeof eventActors)[number];
