import type { FinanceResponse } from "@prumo/shared/schemas/finance.schema";
import type { GoalResponse } from "@prumo/shared/schemas/goal.schema";
import type { ListedTask, TaskBoardResponse } from "@prumo/shared/schemas/task.schema";
import { financesOf } from "./finances";
import { goalListOf } from "./goals";
import { historyOf } from "./history";
import { taskBoardOf } from "./tasks";

type Answer = { status: number; body?: unknown };

/** Um pedido que o app fez. */
export type ApiRequest = {
  /** "POST /goals". */
  endpoint: string;
  body: unknown;
  authorization: string | null;
};

/** O que a API responde quando o teste não diz nada: está no ar, aceita a chave e não tem dados. */
const DEFAULT_ANSWERS: Record<string, Answer> = {
  "GET /health": { status: 200, body: { status: "ok" } },
  "GET /access": { status: 204 },
  "GET /chat/sessions": { status: 200, body: { engine: "rules", sessions: [] } },
  "GET /goals": { status: 200, body: goalListOf([]) },
  "GET /tasks": { status: 200, body: taskBoardOf([]) },
  "GET /finances": { status: 200, body: financesOf() },
  "GET /history": { status: 200, body: historyOf() },
  "GET /cycles/current/review": { status: 200, body: { review: null } },
  "POST /cycles/settle": { status: 204 },
};

/**
 * Nos testes, fica no lugar da API (ver `setup.ts`): responde o que o teste mandar e anota o que foi
 * pedido. Um endereço sem resposta combinada falha, dizendo qual é.
 */
export class FakeApi {
  private answers: Record<string, Answer> = DEFAULT_ANSWERS;
  private isOffline = false;
  private held = new Set<string>();
  requests: ApiRequest[] = [];

  reset(): void {
    this.answers = DEFAULT_ANSWERS;
    this.isOffline = false;
    this.held = new Set();
    this.requests = [];
  }

  answer(endpoint: string, status: number, body?: unknown): void {
    this.answers = { ...this.answers, [endpoint]: { status, body } };
  }

  refuse(endpoint: string, status: number, reason: string): void {
    this.answer(endpoint, status, { reason });
  }

  /** As metas que `GET /goals` devolve; a primeira fica em foco. */
  hasGoals(goals: GoalResponse[]): void {
    this.answer("GET /goals", 200, goalListOf(goals));
  }

  hasTasks(tasks: ListedTask[], overrides: Partial<TaskBoardResponse> = {}): void {
    this.answer("GET /tasks", 200, taskBoardOf(tasks, overrides));
  }

  hasFinances(overrides: Partial<FinanceResponse>): void {
    this.answer("GET /finances", 200, financesOf(overrides));
  }

  /** O pedido fica sem resposta até ser interrompido. */
  hold(endpoint: string): void {
    this.held.add(endpoint);
  }

  goOffline(isOffline = true): void {
    this.isOffline = isOffline;
  }

  requestsTo(endpoint: string): ApiRequest[] {
    return this.requests.filter((request) => request.endpoint === endpoint);
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const endpoint = `${request.method} ${new URL(request.url).pathname}`;
    const text = await request.text();
    this.requests.push({
      endpoint,
      body: text === "" ? null : JSON.parse(text),
      authorization: request.headers.get("Authorization"),
    });
    if (this.isOffline) throw new TypeError("Failed to fetch");
    if (this.held.has(endpoint)) {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) return reject(signal.reason);
        signal?.addEventListener("abort", () => reject(signal.reason));
      });
    }
    const answer = this.answers[endpoint];
    if (answer === undefined) throw new Error(`Sem resposta combinada para ${endpoint}`);
    const body = answer.body === undefined ? null : JSON.stringify(answer.body);
    return new Response(body, { status: answer.status });
  };
}

export const fakeApi = new FakeApi();
