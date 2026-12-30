import type { GitHubRefusal, GitHubStatus } from "@prumo/shared/schemas/connection.schema";
import { ValidationError } from "../helpers/application-error.ts";
import {
  GitHubAccessRevokedError,
  type GitHubApi,
  GitHubForbiddenError,
} from "../infra/github/github-api.ts";
import {
  type GitHubConnectionRepository,
  NO_GITHUB_CONNECTION,
} from "../repositories/github-connection.repository.ts";

/** A conta do GitHub da pessoa: conectar, desconectar e usar a chave dela. */
export class GitHubConnectionService {
  private readonly repository: GitHubConnectionRepository;
  private readonly github: GitHubApi;

  constructor(repository: GitHubConnectionRepository, github: GitHubApi) {
    this.repository = repository;
    this.github = github;
  }

  async status(): Promise<GitHubStatus> {
    const { token, needsReconnect } = await this.repository.find();
    if (token === null) return "disconnected";
    return needsReconnect ? "expired" : "connected";
  }

  /** Só guarda a chave que o GitHub aceitou. */
  async connect(token: string): Promise<void> {
    try {
      await this.github.listRepositories(token);
    } catch (error) {
      const isRefused =
        error instanceof GitHubAccessRevokedError || error instanceof GitHubForbiddenError;
      if (!isRefused) throw error;
      throw new ValidationError<GitHubRefusal>("github-token-refused");
    }
    // Chave nova, contagem nova: o que já aconteceu não dispara fluxo.
    await this.repository.save({ ...NO_GITHUB_CONNECTION, token });
  }

  disconnect(): Promise<void> {
    return this.repository.save(NO_GITHUB_CONNECTION);
  }

  /** Vazio quando não há conta conectada. */
  async listRepositories(): Promise<string[]> {
    const used = await this.use((github, token) => github.listRepositories(token));
    return used?.result ?? [];
  }

  /** Faz `work` com a chave da pessoa. `null` se não há chave, ou se o GitHub a recusou. */
  async use<Result>(
    work: (github: GitHubApi, token: string) => Promise<Result>,
  ): Promise<{ result: Result } | null> {
    const { token, needsReconnect } = await this.repository.find();
    if (token === null || needsReconnect) return null;
    try {
      return { result: await work(this.github, token) };
    } catch (error) {
      if (!(error instanceof GitHubAccessRevokedError)) throw error;
      await this.repository.save({ ...(await this.repository.find()), needsReconnect: true });
      return null;
    }
  }
}
