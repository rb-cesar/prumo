import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import type { FlowData } from "../../../model/data.ts";
import { GITHUB_EVENT_TYPES } from "./events/index.ts";
import { GITHUB_SERVICE } from "./service.ts";

const settingsSchema = z.object({
  /** `null` enquanto a pessoa não escolheu. */
  event: z.enum(GITHUB_EVENT_TYPES).nullable(),
  /** `dono/nome`; `null` enquanto a pessoa não escolheu. */
  repository: z.string().nullable(),
});
export type GitHubTriggerSettings = z.output<typeof settingsSchema>;

const SAMPLE_ITEM: FlowData = {
  titulo: "Erro ao salvar a tarefa",
  numero: 12,
  autor: "alguem",
  link: "https://github.com/voce/projeto/issues/12",
};

/** Trigger: uma issue ou um pull request muda num repositório. */
export const gitHubTrigger = defineInput({
  type: "github-trigger",
  family: "input",
  settings: settingsSchema,
  initialSettings: { event: null, repository: null },
  actions: [
    {
      operation: "start",
      title: "Quando algo acontecer no GitHub",
      purpose: "Uma issue ou um pull request muda num repositório.",
      params: [
        { name: "repository", label: "Repositório", kind: "repository", required: true },
        {
          name: "event",
          label: "Quando",
          kind: "choice",
          required: true,
          options: {
            "issue-opened": "Uma issue abrir",
            "issue-closed": "Uma issue fechar",
            "pr-opened": "Um pull request abrir",
            "pr-merged": "Um pull request entrar",
          },
        },
      ],
    },
  ],
  sample: SAMPLE_ITEM,
  bringsTask: false,
  isIncomplete: ({ event, repository }) => event === null || repository === null,
  listensTo: ({ event, repository }) =>
    event === null || repository === null ? null : { service: GITHUB_SERVICE, channel: repository },
  start(signal, { event, repository }, activeSince) {
    if (signal.kind !== "external" || signal.service !== GITHUB_SERVICE) return null;
    if (signal.channel !== repository || signal.type !== event) return null;
    if (signal.at <= activeSince) return null;
    return { key: signal.key, taskId: null, data: signal.data };
  },
});
