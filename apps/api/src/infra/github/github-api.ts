/* O que o Prumo pede ao GitHub, em HTTP puro, com a chave de acesso que a pessoa criou. */

export type GitHubIssue = {
  number: number;
  title: string;
  html_url: string;
  user: { login: string } | null;
  created_at: string;
  closed_at: string | null;
  body?: string | null;
  state?: "open" | "closed";
  /** Só vem nos pull requests. */
  pull_request?: { merged_at: string | null };
};

/** O GitHub não aceita mais a chave: a pessoa precisa conectar de novo. */
export class GitHubAccessRevokedError extends Error {}

/** A chave não deixa fazer isso neste repositório. */
export class GitHubForbiddenError extends Error {}

export type GitHubApi = {
  /** `dono/nome`, os mexidos por último primeiro. */
  listRepositories(token: string): Promise<string[]>;
  /** As issues e os pull requests mexidos desde `since`. */
  listUpdated(token: string, repository: string, since: Date): Promise<GitHubIssue[]>;
  /** As issues ou os pull requests abertos, os mais novos primeiro. */
  listOpen(token: string, repository: string, kind: "issues" | "pulls"): Promise<GitHubIssue[]>;
  create(
    token: string,
    repository: string,
    issue: { title: string; body: string | null },
  ): Promise<GitHubIssue>;
  /** `null` se a issue não existe. */
  comment(
    token: string,
    repository: string,
    number: number,
    body: string,
  ): Promise<{ html_url: string } | null>;
  /** `null` se a issue não existe. */
  close(token: string, repository: string, number: number): Promise<GitHubIssue | null>;
  /** `null` se a issue não existe. */
  find(token: string, repository: string, number: number): Promise<GitHubIssue | null>;
  /** `null` se a issue não existe. */
  update(
    token: string,
    repository: string,
    number: number,
    changes: { title?: string; body?: string; state?: "open" },
  ): Promise<GitHubIssue | null>;
};

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const API_URL = "https://api.github.com";
const API_VERSION = "2022-11-28";
const TIMEOUT_IN_MS = 10_000;
const PAGE_SIZE = 100;
/** Um repositório muito movimentado não segura a passada inteira. */
const MAX_PAGES = 5;

/** `dono/nome` no endereço. */
const pathOf = (repository: string) =>
  `/repos/${repository.split("/").map(encodeURIComponent).join("/")}`;

export class HttpGitHubApi implements GitHubApi {
  private readonly fetchFn: FetchFn;

  constructor(fetchFn: FetchFn = (url, init) => fetch(url, init)) {
    this.fetchFn = fetchFn;
  }

  async listRepositories(token: string): Promise<string[]> {
    const path = `/user/repos?sort=pushed&per_page=${PAGE_SIZE}`;
    const repositories = await this.listAll<{ full_name: string }>(token, path);
    return repositories.map((repository) => repository.full_name);
  }

  listUpdated(token: string, repository: string, since: Date): Promise<GitHubIssue[]> {
    const parameters = new URLSearchParams({
      state: "all",
      sort: "updated",
      direction: "asc",
      since: since.toISOString(),
      per_page: String(PAGE_SIZE),
    });
    return this.listAll<GitHubIssue>(token, `${pathOf(repository)}/issues?${parameters}`);
  }

  async listOpen(
    token: string,
    repository: string,
    kind: "issues" | "pulls",
  ): Promise<GitHubIssue[]> {
    const path = `${pathOf(repository)}/${kind}?state=open&per_page=${PAGE_SIZE}`;
    const items = await this.listAll<GitHubIssue>(token, path);
    // A lista de issues do GitHub traz os pull requests junto.
    return kind === "issues" ? items.filter((item) => item.pull_request === undefined) : items;
  }

  async create(
    token: string,
    repository: string,
    { title, body }: { title: string; body: string | null },
  ): Promise<GitHubIssue> {
    const request = { method: "POST", body: { title, ...(body === null ? {} : { body }) } };
    const response = await this.send(token, `${pathOf(repository)}/issues`, request);
    return this.bodyOf<GitHubIssue>(response);
  }

  async comment(
    token: string,
    repository: string,
    number: number,
    body: string,
  ): Promise<{ html_url: string } | null> {
    const path = `${pathOf(repository)}/issues/${number}/comments`;
    const response = await this.send(token, path, { method: "POST", body: { body } });
    return this.bodyOrNull<{ html_url: string }>(response);
  }

  async close(token: string, repository: string, number: number): Promise<GitHubIssue | null> {
    const path = `${pathOf(repository)}/issues/${number}`;
    const request = { method: "PATCH", body: { state: "closed" } };
    return this.bodyOrNull<GitHubIssue>(await this.send(token, path, request));
  }

  async find(token: string, repository: string, number: number): Promise<GitHubIssue | null> {
    const response = await this.send(token, `${pathOf(repository)}/issues/${number}`);
    return this.bodyOrNull<GitHubIssue>(response);
  }

  async update(
    token: string,
    repository: string,
    number: number,
    changes: { title?: string; body?: string; state?: "open" },
  ): Promise<GitHubIssue | null> {
    const path = `${pathOf(repository)}/issues/${number}`;
    const response = await this.send(token, path, { method: "PATCH", body: changes });
    return this.bodyOrNull<GitHubIssue>(response);
  }

  private async listAll<Item>(token: string, path: string): Promise<Item[]> {
    const items: Item[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const response = await this.send(token, `${path}&page=${page}`);
      const found = await this.bodyOf<Item[]>(response);
      items.push(...found);
      if (found.length < PAGE_SIZE) break;
    }
    return items;
  }

  private async bodyOrNull<Body>(response: Response): Promise<Body | null> {
    if (response.status === 404 || response.status === 410) return null;
    return this.bodyOf<Body>(response);
  }

  private async bodyOf<Body>(response: Response): Promise<Body> {
    if (response.status === 401) throw new GitHubAccessRevokedError("chave recusada");
    // 403 também é o limite de pedidos; esse passa sozinho e não é falta de permissão.
    const isRateLimit = response.headers.get("x-ratelimit-remaining") === "0";
    if (response.status === 403 && !isRateLimit) throw new GitHubForbiddenError("sem permissão");
    if (!response.ok) throw new Error(`O GitHub respondeu ${response.status}.`);
    return (await response.json()) as Body;
  }

  private send(
    token: string,
    path: string,
    { method = "GET", body }: { method?: string; body?: unknown } = {},
  ): Promise<Response> {
    return this.fetchFn(`${API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        // O GitHub recusa pedido sem User-Agent.
        "User-Agent": "prumo",
        "X-GitHub-Api-Version": API_VERSION,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_IN_MS),
    });
  }
}
