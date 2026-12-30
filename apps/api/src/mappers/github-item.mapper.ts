import type { GitHubItem } from "trama-engine";
import type { GitHubIssue } from "../infra/github/github-api.ts";

const dateOf = (value: string | null | undefined) => (value ? new Date(value) : null);

/** Uma issue como o GitHub a entrega, no formato que o plugin traduz. */
export function gitHubItemOf(repository: string, issue: GitHubIssue): GitHubItem {
  return {
    repository,
    number: issue.number,
    title: issue.title,
    author: issue.user?.login ?? "",
    link: issue.html_url,
    isPullRequest: issue.pull_request !== undefined,
    createdAt: new Date(issue.created_at),
    closedAt: dateOf(issue.closed_at),
    mergedAt: dateOf(issue.pull_request?.merged_at),
  };
}
