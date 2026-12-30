import {
  GitHubAccessRevokedError,
  type GitHubApi,
  GitHubForbiddenError,
  type GitHubIssue,
} from "../infra/github/github-api.ts";

type Stored = GitHubIssue & { repository: string; updated_at: number };

/** Um GitHub na memória, com um repositório que a chave não deixa escrever. */
export class FakeGitHub implements GitHubApi {
  readonly issues: Stored[] = [];
  readonly comments: { repository: string; number: number; body: string }[] = [];
  /** Quantas vezes se perguntou o que mudou. */
  listCount = 0;
  isRevoked = false;
  readonly readOnly = "outra/publica";
  private nextNumber = 1;
  /** Depois do "agora" dos testes, para o que acontece contar como novo. */
  private moment = Date.parse("2027-01-01T00:00:00Z");

  personOpens(title: string, repository = "ana/casa"): number {
    return this.add(repository, title, "ana").number;
  }

  async listRepositories(token: string): Promise<string[]> {
    if (this.isRevoked || token === "errada") throw new GitHubAccessRevokedError("recusada");
    return ["ana/casa", this.readOnly];
  }

  async listUpdated(_token: string, repository: string, since: Date): Promise<GitHubIssue[]> {
    this.listCount += 1;
    if (this.isRevoked) throw new GitHubAccessRevokedError("recusada");
    return this.issues.filter(
      (issue) => issue.repository === repository && issue.updated_at >= since.getTime(),
    );
  }

  async listOpen(_token: string, repository: string, kind: "issues" | "pulls") {
    if (this.isRevoked) throw new GitHubAccessRevokedError("recusada");
    return this.issues.filter(
      (issue) =>
        issue.repository === repository &&
        issue.closed_at === null &&
        (issue.pull_request !== undefined) === (kind === "pulls"),
    );
  }

  async create(_token: string, repository: string, { title }: { title: string }) {
    this.checkWrite(repository);
    return this.add(repository, title, "ana");
  }

  async comment(_token: string, repository: string, number: number, body: string) {
    this.checkWrite(repository);
    const issue = this.lookup(repository, number);
    if (issue === undefined) return null;
    this.comments.push({ repository, number, body });
    return { html_url: `${issue.html_url}#comentario` };
  }

  async find(_token: string, repository: string, number: number) {
    return this.lookup(repository, number) ?? null;
  }

  async update(
    _token: string,
    repository: string,
    number: number,
    changes: { title?: string; body?: string; state?: "open" },
  ) {
    const issue = this.lookup(repository, number);
    if (issue === undefined) return null;
    Object.assign(issue, changes);
    return issue;
  }

  async close(_token: string, repository: string, number: number) {
    this.checkWrite(repository);
    const issue = this.lookup(repository, number);
    if (issue === undefined) return null;
    issue.updated_at = this.tick();
    issue.closed_at = new Date(issue.updated_at).toISOString();
    return issue;
  }

  private lookup(repository: string, number: number) {
    return this.issues.find((issue) => issue.repository === repository && issue.number === number);
  }

  private add(repository: string, title: string, login: string): Stored {
    const number = this.nextNumber++;
    const moment = this.tick();
    const issue: Stored = {
      repository,
      number,
      title,
      html_url: `https://github.test/${repository}/issues/${number}`,
      user: { login },
      created_at: new Date(moment).toISOString(),
      closed_at: null,
      updated_at: moment,
    };
    this.issues.push(issue);
    return issue;
  }

  private checkWrite(repository: string): void {
    if (this.isRevoked) throw new GitHubAccessRevokedError("recusada");
    if (repository === this.readOnly) throw new GitHubForbiddenError("sem permissão");
  }

  private tick(): number {
    this.moment += 1000;
    return this.moment;
  }
}
