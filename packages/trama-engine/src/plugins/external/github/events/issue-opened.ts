import type { ExternalTranslator } from "../../../../external/external-event-factory.ts";
import { type GitHubItem, signalOf } from "./github-item.ts";

/** Uma issue nova. */
export const issueOpened: ExternalTranslator<"issue-opened", GitHubItem> = {
  type: "issue-opened",
  translate: (item, now) =>
    item.isPullRequest ? null : signalOf(item, { type: "issue-opened", at: item.createdAt, now }),
};
