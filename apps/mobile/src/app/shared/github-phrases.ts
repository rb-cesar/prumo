/* As frases dos Nodes do GitHub. */

import type { FlowSettingsOf, GitHubEventType } from "trama-engine/editor";
import { chosen, type Part, text } from "./flow-phrase-parts";

/** O sujeito e o que acontece com ele. */
const EVENT_PHRASES: Record<GitHubEventType, readonly [string, string]> = {
  "issue-opened": ["Quando uma issue ", "for aberta"],
  "issue-closed": ["Quando uma issue ", "for fechada"],
  "pr-opened": ["Quando um pull request ", "for aberto"],
  "pr-merged": ["Quando um pull request ", "for juntado"],
};

/** O nome sem o dono, que é como a pessoa fala do repositório. */
export const repositoryName = (repository: string | null) => repository?.split("/")[1];

export function gitHubTriggerPhrase({
  event,
  repository,
}: FlowSettingsOf<"github-trigger">): Array<Part<FlowSettingsOf<"github-trigger">>> {
  const [subject, happens] = event === null ? ["Quando ", undefined] : EVENT_PHRASES[event];
  return [
    text(subject),
    chosen("event", happens),
    text(" no repositório "),
    chosen("repository", repositoryName(repository)),
  ];
}

const ACTION_PHRASES = {
  "list-issues": "Listar as issues abertas do repositório ",
  "list-pulls": "Listar os pull requests abertos do repositório ",
  create: "Criar uma issue no repositório ",
  comment: "Comentar na issue que chegou, no repositório ",
  close: "Fechar a issue que chegou, no repositório ",
  get: "Buscar uma issue no repositório ",
  change: "Mudar a issue que chegou, no repositório ",
  reopen: "Reabrir a issue que chegou, no repositório ",
} as const;

export function gitHubActionPhrase({
  operation,
  repository,
  list,
  mode,
}: FlowSettingsOf<"github-action">): Array<Part<FlowSettingsOf<"github-action">>> {
  if (operation === null) return [chosen("operation", undefined)];
  if (operation === "create-each") {
    const what = mode === "each" ? "uma issue para cada item de " : "uma issue com os itens de ";
    return [
      text(`Criar ${what}`),
      chosen("list", list ?? undefined),
      text(" no repositório "),
      chosen("repository", repositoryName(repository)),
    ];
  }
  return [text(ACTION_PHRASES[operation]), chosen("repository", repositoryName(repository))];
}
