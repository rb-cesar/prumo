import type { ExternalTranslator } from "../../../../external/external-event-factory.ts";
import { type GitHubItem, signalOf } from "./github-item.ts";

/** Uma issue fechada. */
export const issueClosed: ExternalTranslator<"issue-closed", GitHubItem> = {
  type: "issue-closed",
  translate: (item, now) =>
    item.isPullRequest || item.closedAt === null
      ? null
      : signalOf(item, { type: "issue-closed", at: item.closedAt, now }),
};
