import { createExternalEventFactory } from "../../../../external/external-event-factory.ts";
import { issueClosed } from "./issue-closed.ts";
import { issueOpened } from "./issue-opened.ts";
import { pullRequestMerged } from "./pr-merged.ts";
import { pullRequestOpened } from "./pr-opened.ts";

export type { GitHubItem } from "./github-item.ts";

export const GITHUB_EVENT_TYPES = [
  "issue-opened",
  "issue-closed",
  "pr-opened",
  "pr-merged",
] as const;
export type GitHubEventType = (typeof GITHUB_EVENT_TYPES)[number];

export const gitHubEventFactory = createExternalEventFactory([
  issueOpened,
  issueClosed,
  pullRequestOpened,
  pullRequestMerged,
]);
