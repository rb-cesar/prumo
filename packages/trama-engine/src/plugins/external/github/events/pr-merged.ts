import type { ExternalTranslator } from "../../../../external/external-event-factory.ts";
import { type GitHubItem, signalOf } from "./github-item.ts";

/** Um pull request juntado; o que foi fechado sem juntar não conta. */
export const pullRequestMerged: ExternalTranslator<"pr-merged", GitHubItem> = {
  type: "pr-merged",
  translate: (item, now) =>
    item.mergedAt === null ? null : signalOf(item, { type: "pr-merged", at: item.mergedAt, now }),
};
