import type { ExternalTranslator } from "../../../../external/external-event-factory.ts";
import { type GitHubItem, signalOf } from "./github-item.ts";

/** Um pull request novo. */
export const pullRequestOpened: ExternalTranslator<"pr-opened", GitHubItem> = {
  type: "pr-opened",
  translate: (item, now) =>
    !item.isPullRequest ? null : signalOf(item, { type: "pr-opened", at: item.createdAt, now }),
};
