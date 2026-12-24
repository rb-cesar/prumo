/* Uma issue ou um pull request como a API o entrega, antes da tradução, e os dados que ele vira. */

import type { ExternalSignal } from "../../../../events/signal.ts";
import type { FlowData } from "../../../../model/data.ts";
import { GITHUB_SERVICE } from "../service.ts";

export type GitHubItem = {
  /** `dono/nome`. */
  repository: string;
  number: number;
  title: string;
  author: string;
  link: string;
  isPullRequest: boolean;
  createdAt: Date;
  closedAt: Date | null;
  /** Só em pull request. */
  mergedAt: Date | null;
};

/** Os nomes que a pessoa vê no código do Node. */
const dataOf = ({ title, number, author, link }: GitHubItem): FlowData => ({
  titulo: title,
  numero: number,
  autor: author,
  link,
});

export function signalOf(
  item: GitHubItem,
  { type, at, now }: { type: string; at: Date; now: Date },
): ExternalSignal {
  return {
    kind: "external",
    service: GITHUB_SERVICE,
    type,
    channel: item.repository,
    // A hora entra na chave: uma issue fechada de novo é outro acontecimento.
    key: `${item.repository}#${item.number}:${type}:${at.toISOString()}`,
    at,
    now,
    taskId: null,
    data: dataOf(item),
  };
}
