import type { Link, Point, Port } from "./geometry";

export type Tile = {
  id: string;
  position: Point;
  ports: readonly Port[];
  title: string;
  subtitle: string;
  color: string;
  path: string;
  isTrigger: boolean;
  /** Como foi na última execução; `null` se não rodou. */
  status: "done" | "failed" | "waiting" | null;
  /** Falta alguma coisa para o fluxo poder ligar. */
  hasWarning: boolean;
};

export type CanvasLink = Link & {
  /** Quantos itens passaram na execução; `null` se não passou. */
  count: number | null;
};
