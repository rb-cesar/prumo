/* Porta: escrever nas issues de um repositório. */

export type GitHubFailure = "issue-not-found" | "not-allowed" | "not-connected";

export type CreatedIssue = { number: number; link: string };

type IssueWrite = {
  /** Sempre o mesmo para o mesmo passo: repetir não escreve de novo. */
  id: string;
  /** `dono/nome`. */
  repository: string;
};

export type GitHubActions = {
  create(
    issue: IssueWrite & { title: string; body: string | null },
  ): Promise<CreatedIssue | GitHubFailure>;
  comment(comment: IssueWrite & { number: number; body: string }): Promise<"done" | GitHubFailure>;
  close(issue: IssueWrite & { number: number }): Promise<"done" | GitHubFailure>;
};
