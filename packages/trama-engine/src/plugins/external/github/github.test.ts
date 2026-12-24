import { describe, expect, it } from "vitest";
import { listenedChannels } from "../../../external/listening.ts";
import { makeEdge, makeFlow, makeNode } from "../../../testing/flow-builders.ts";
import { type GitHubItem, gitHubEventFactory } from "./events/index.ts";
import { gitHubAction } from "./github.action.ts";
import { gitHubTrigger } from "./github.trigger.ts";

const activeSince = new Date("2026-12-23T10:00:00Z");
const later = new Date("2026-12-23T11:00:00Z");

const item = (fields: Partial<GitHubItem> = {}): GitHubItem => ({
  repository: "ana/casa",
  number: 7,
  title: "Trocar a torneira",
  author: "ana",
  link: "https://github.com/ana/casa/issues/7",
  isPullRequest: false,
  createdAt: later,
  closedAt: null,
  mergedAt: null,
  ...fields,
});

const startOf = (
  type: "issue-opened" | "issue-closed" | "pr-opened" | "pr-merged",
  fields: Partial<GitHubItem> = {},
  repository = "ana/casa",
) => {
  const signal = gitHubEventFactory.create(type, item(fields), later);
  if (signal === null) return null;
  return gitHubTrigger.start(signal, { event: type, repository }, activeSince);
};

describe("plugin do GitHub", () => {
  it("o Trigger entrega título, número, autor e link, só do repositório escolhido", () => {
    expect(startOf("issue-opened")?.data).toEqual({
      titulo: "Trocar a torneira",
      numero: 7,
      autor: "ana",
      link: "https://github.com/ana/casa/issues/7",
    });
    expect(startOf("issue-opened", {}, "ana/outro")).toBeNull();
  });

  it("separa issue de pull request, e fechado de juntado", () => {
    expect(startOf("issue-opened", { isPullRequest: true })).toBeNull();
    expect(startOf("pr-opened")).toBeNull();
    expect(startOf("issue-closed", { isPullRequest: true, closedAt: later })).toBeNull();
    expect(startOf("pr-merged", { isPullRequest: true, closedAt: later })).toBeNull();
    expect(startOf("pr-merged", { isPullRequest: true, mergedAt: later })).not.toBeNull();
  });

  it("ignora o que aconteceu antes de o fluxo ser ligado", () => {
    const createdAt = new Date("2026-12-23T09:00:00Z");

    expect(startOf("issue-opened", { createdAt })).toBeNull();
  });

  it("só escuta o repositório de um Trigger preenchido", () => {
    const flow = makeFlow(
      [
        makeNode("in", "github-trigger", { event: "issue-opened", repository: "ana/casa" }),
        makeNode("out", "notice-action", { message: { from: "field", name: "titulo" } }),
      ],
      [makeEdge("in", "out")],
    );

    expect(listenedChannels([flow])).toEqual(new Map([["github", ["ana/casa"]]]));
    expect(gitHubTrigger.listensTo?.({ event: null, repository: "ana/casa" })).toBeNull();
  });

  it("a Action pede o que a operação precisa, e nasce pedindo o ok", () => {
    const settings = gitHubAction.initialSettings;
    const issue = { from: "field" as const, name: "numero" };
    const close = { ...settings, operation: "close" as const, repository: "ana/casa" };

    expect(gitHubAction.initialAsksFirst).toBe(true);
    expect(gitHubAction.isMissingText(close)).toBe(true);
    expect(gitHubAction.isMissingText({ ...close, issue })).toBe(false);
    expect(gitHubAction.needs({ ...close, issue })).toEqual([{ name: "numero", kind: "number" }]);
  });
});
