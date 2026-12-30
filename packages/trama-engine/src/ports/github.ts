/* Porta: escrever nas issues de um repositório. */

export type GitHubFailure = "issue-not-found" | "not-allowed" | "not-connected";

export type CreatedIssue = { number: number; link: string };

/** Uma issue ou um pull request aberto, com os nomes que viram colunas e campos. */
export type GitHubListedItem = {
  numero: number;
  titulo: string;
  autor: string;
  link: string;
  /** `AAAA-MM-DD`. */
  criado: string;
};

export type GitHubListKind = "issues" | "pulls";

type IssueWrite = {
  /** Sempre o mesmo para o mesmo passo: repetir não escreve de novo. */
  id: string;
  /** `dono/nome`. */
  repository: string;
};

/** Uma issue só, com o texto. */
export type GitHubIssueDetail = GitHubListedItem & { texto: string; situacao: string };

export type GitHubActions = {
  /** Só lê. */
  find(repository: string, number: number): Promise<GitHubIssueDetail | GitHubFailure>;
  /** `null` mantém o que a issue já tem. */
  change(
    issue: IssueWrite & { number: number; title: string | null; body: string | null },
  ): Promise<"done" | GitHubFailure>;
  reopen(issue: IssueWrite & { number: number }): Promise<"done" | GitHubFailure>;
  /** As abertas, das mais novas para as mais antigas. Só lê. */
  list(repository: string, kind: GitHubListKind): Promise<GitHubListedItem[] | GitHubFailure>;
  create(
    issue: IssueWrite & { title: string; body: string | null },
  ): Promise<CreatedIssue | GitHubFailure>;
  comment(comment: IssueWrite & { number: number; body: string }): Promise<"done" | GitHubFailure>;
  close(issue: IssueWrite & { number: number }): Promise<"done" | GitHubFailure>;
};
