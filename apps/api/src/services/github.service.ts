import {
  type CreatedIssue,
  dayOf,
  type ExternalAdapter,
  type ExternalReading,
  type ExternalSignal,
  GITHUB_EVENT_TYPES,
  GITHUB_SERVICE,
  type GitHubActions,
  type GitHubFailure,
  type GitHubIssueDetail,
  type GitHubListedItem,
  type GitHubListKind,
  gitHubEventFactory,
} from "trama-engine";
import type { Clock } from "../infra/clock.ts";
import {
  GitHubAccessRevokedError,
  type GitHubApi,
  GitHubForbiddenError,
  type GitHubIssue,
} from "../infra/github/github-api.ts";
import { gitHubItemOf } from "../mappers/github-item.mapper.ts";
import type { GitHubConnectionRepository } from "../repositories/github-connection.repository.ts";
import type {
  GitHubWrite,
  GitHubWriteRepository,
} from "../repositories/github-write.repository.ts";
import type { GitHubConnectionService } from "./github-connection.service.ts";

/** Folga para o relógio do GitHub não estar igual ao daqui. Repetidos caem pela chave do sinal. */
const CLOCK_SKEW_IN_MS = 60_000;

const NOTHING: ExternalReading = { signals: [], commit: async () => {} };

/** A hora da última olhada em cada repositório. */
type Cursors = Record<string, string>;

const cursorsOf = (stored: string | null): Cursors => (stored === null ? {} : JSON.parse(stored));

type GitHubDependencies = {
  connectionService: GitHubConnectionService;
  connectionRepository: GitHubConnectionRepository;
  writeRepository: GitHubWriteRepository;
  clock: Clock;
};

type Written = Pick<GitHubWrite, "number" | "link" | "closedAt">;

/**
 * O GitHub como um serviço de fora da Trama Engine: conta o que aconteceu nos repositórios que algum
 * fluxo escuta e cria, comenta e fecha issues.
 */
export class GitHubService implements ExternalAdapter, GitHubActions {
  readonly service = GITHUB_SERVICE;
  private readonly dependencies: GitHubDependencies;

  constructor(dependencies: GitHubDependencies) {
    this.dependencies = dependencies;
  }

  status() {
    return this.dependencies.connectionService.status();
  }

  async listen(repositories: readonly string[]): Promise<ExternalReading> {
    const { connectionService, connectionRepository, clock } = this.dependencies;
    const now = clock.now();
    const used = await connectionService.use(async (github, token) => {
      const stored = cursorsOf((await connectionRepository.find()).cursors);
      // Repositório que deixou de ser escutado sai daqui: se voltar, começa do zero.
      const cursors: Cursors = {};
      const signals: ExternalSignal[] = [];
      for (const repository of repositories) {
        const before = stored[repository];
        // Na primeira olhada só marca o ponto de partida.
        if (before === undefined) {
          cursors[repository] = now.toISOString();
          continue;
        }
        try {
          const since = new Date(Date.parse(before) - CLOCK_SKEW_IN_MS);
          const issues = await github.listUpdated(token, repository, since);
          signals.push(...(await this.signalsOf(repository, issues, since)));
          cursors[repository] = now.toISOString();
        } catch (error) {
          if (error instanceof GitHubAccessRevokedError) throw error;
          // Um repositório com problema não para os outros; a próxima olhada lê de onde parou.
          console.error(error);
          cursors[repository] = before;
        }
      }
      return { signals, cursors };
    });
    if (used === null) return NOTHING;
    const { signals, cursors } = used.result;
    return {
      signals,
      commit: async () => {
        const connection = await connectionRepository.find();
        await connectionRepository.save({ ...connection, cursors: JSON.stringify(cursors) });
      },
    };
  }

  async forget(): Promise<void> {
    const { connectionRepository } = this.dependencies;
    const connection = await connectionRepository.find();
    if (connection.cursors === null) return;
    await connectionRepository.save({ ...connection, cursors: null });
  }

  async list(
    repository: string,
    kind: GitHubListKind,
  ): Promise<GitHubListedItem[] | GitHubFailure> {
    try {
      const used = await this.dependencies.connectionService.use((github, token) =>
        github.listOpen(token, repository, kind),
      );
      if (used === null) return "not-connected";
      return used.result.map((issue) => ({
        numero: issue.number,
        titulo: issue.title,
        autor: issue.user?.login ?? "",
        link: issue.html_url,
        criado: dayOf(new Date(issue.created_at), this.dependencies.clock.timeZone),
      }));
    } catch (error) {
      if (error instanceof GitHubForbiddenError) return "not-allowed";
      throw error;
    }
  }

  async find(repository: string, number: number): Promise<GitHubIssueDetail | GitHubFailure> {
    return this.onIssue(
      (github, token) => github.find(token, repository, number),
      (issue) => ({
        numero: issue.number,
        titulo: issue.title,
        autor: issue.user?.login ?? "",
        link: issue.html_url,
        criado: dayOf(new Date(issue.created_at), this.dependencies.clock.timeZone),
        texto: issue.body ?? "",
        situacao: issue.state === "closed" ? "concluída" : "aberta",
      }),
    );
  }

  /* Mudar e reabrir não são guardados: repetir o pedido dá no mesmo. */
  change({ repository, number, title, body }: Parameters<GitHubActions["change"]>[0]) {
    const changes = { ...(title === null ? {} : { title }), ...(body === null ? {} : { body }) };
    return this.onIssue(
      (github, token) => github.update(token, repository, number, changes),
      () => "done" as const,
    );
  }

  reopen({ repository, number }: Parameters<GitHubActions["reopen"]>[0]) {
    return this.onIssue(
      (github, token) => github.update(token, repository, number, { state: "open" }),
      () => "done" as const,
    );
  }

  private async onIssue<Result>(
    work: (github: GitHubApi, token: string) => Promise<GitHubIssue | null>,
    read: (issue: GitHubIssue) => Result,
  ): Promise<Result | GitHubFailure> {
    try {
      const used = await this.dependencies.connectionService.use(work);
      if (used === null) return "not-connected";
      return used.result === null ? "issue-not-found" : read(used.result);
    } catch (error) {
      if (error instanceof GitHubForbiddenError) return "not-allowed";
      throw error;
    }
  }

  async create({
    id,
    repository,
    title,
    body,
  }: Parameters<GitHubActions["create"]>[0]): Promise<CreatedIssue | GitHubFailure> {
    const written = await this.writeOnce(id, repository, "create", async (github, token) => {
      const issue = await github.create(token, repository, { title, body });
      return { number: issue.number, link: issue.html_url, closedAt: null };
    });
    return typeof written === "string" ? written : { number: written.number, link: written.link };
  }

  async comment({ id, repository, number, body }: Parameters<GitHubActions["comment"]>[0]) {
    const written = await this.writeOnce(id, repository, "comment", async (github, token) => {
      const comment = await github.comment(token, repository, number, body);
      return comment === null ? null : { number, link: comment.html_url, closedAt: null };
    });
    return typeof written === "string" ? written : "done";
  }

  async close({ id, repository, number }: Parameters<GitHubActions["close"]>[0]) {
    const written = await this.writeOnce(id, repository, "close", async (github, token) => {
      const issue = await github.close(token, repository, number);
      if (issue === null) return null;
      const closedAt = issue.closed_at === null ? null : new Date(issue.closed_at);
      return { number, link: issue.html_url, closedAt };
    });
    return typeof written === "string" ? written : "done";
  }

  /** Escreve uma vez por passo e guarda o que escreveu. `work` devolve `null` se a issue não existe. */
  private async writeOnce(
    stepId: string,
    repository: string,
    kind: GitHubWrite["kind"],
    work: (github: GitHubApi, token: string) => Promise<Written | null>,
  ): Promise<Written | GitHubFailure> {
    const { connectionService, writeRepository } = this.dependencies;
    const before = await writeRepository.findByStep(stepId);
    if (before !== null) return before;
    try {
      const used = await connectionService.use(work);
      if (used === null) return "not-connected";
      if (used.result === null) return "issue-not-found";
      await writeRepository.save({ stepId, repository, kind, ...used.result });
      return used.result;
    } catch (error) {
      if (error instanceof GitHubForbiddenError) return "not-allowed";
      throw error;
    }
  }

  private async signalsOf(
    repository: string,
    issues: readonly GitHubIssue[],
    since: Date,
  ): Promise<ExternalSignal[]> {
    const { writeRepository, clock } = this.dependencies;
    const signals: ExternalSignal[] = [];
    for (const issue of issues) {
      const item = gitHubItemOf(repository, issue);
      const writes = await writeRepository.findByIssue(repository, item.number);
      for (const type of GITHUB_EVENT_TYPES) {
        const signal = gitHubEventFactory.create(type, item, clock.now());
        // `since` traz tudo o que foi mexido: só vale o que aconteceu depois dele.
        if (signal === null || signal.at < since) continue;
        // O que o próprio Prumo escreveu não é novidade.
        if (type === "issue-opened" && writes.some((write) => write.kind === "create")) continue;
        const isOwnClose =
          type === "issue-closed" &&
          writes.some((write) => write.closedAt?.getTime() === signal.at.getTime());
        if (isOwnClose) continue;
        signals.push(signal);
      }
    }
    return signals;
  }
}
