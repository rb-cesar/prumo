import type { FinanceResponse } from "@prumo/shared/schemas/finance.schema";
import type { MilestoneSummary } from "@prumo/shared/schemas/milestone.schema";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import { financesOf } from "./finances";
import { today } from "./freeze-day";

export type Answer = { status: number; body?: unknown };

/** Um pedido que o app fez. */
export type ApiRequest = {
  /** "POST /tasks". */
  endpoint: string;
  body: unknown;
  authorization: string | null;
};

/** Responde ao que souber, e `null` ao resto: para o teste que precisa de uma API que guarda. */
type Answerer = (request: ApiRequest) => Answer | null;

/** O que a API responde quando o teste não diz nada: está no ar, aceita a chave e não tem dados. */
const DEFAULT_ANSWERS: Record<string, Answer> = {
  "GET /health": { status: 200, body: { status: "ok" } },
  "GET /access": { status: 204 },
  "GET /activity": { status: 200, body: { today, items: [] } },
  "GET /chat/sessions": { status: 200, body: { engine: "rules", sessions: [] } },
  "GET /tasks": { status: 200, body: { today, tasks: [] } },
  "GET /milestones": { status: 200, body: { today, milestones: [], looseOpenCount: 0 } },
  "GET /flows": { status: 200, body: { flows: [] } },
  "GET /flow-runs": { status: 200, body: { today, recentRuns: [], runsAwaitingApproval: [] } },
  "GET /connections/google": {
    status: 200,
    body: { status: "disconnected", services: {} },
  },
  "GET /connections/google/spreadsheets": {
    status: 200,
    body: { access: "ready", spreadsheets: [] },
  },
  "GET /connections/google/calendars": { status: 200, body: { calendars: [] } },
  "GET /connections/github": { status: 200, body: { status: "disconnected" } },
  "GET /connections/github/repositories": { status: 200, body: { repositories: [] } },
  "GET /flow-notices": { status: 200, body: { notices: [] } },
  "GET /finances": { status: 200, body: financesOf() },
  "POST /chat/understand": { status: 200, body: { understanding: null } },
};

/**
 * Nos testes, fica no lugar da API (ver `setup.ts`): responde o que o teste mandar e anota o que foi
 * pedido. Um endereço sem resposta combinada falha, dizendo qual é.
 */
export class FakeApi {
  private answers: Record<string, Answer> = DEFAULT_ANSWERS;
  private answerer: Answerer = () => null;
  private isOffline = false;
  private held = new Set<string>();
  requests: ApiRequest[] = [];

  reset(): void {
    this.answers = DEFAULT_ANSWERS;
    this.answerer = () => null;
    this.isOffline = false;
    this.held = new Set();
    this.requests = [];
  }

  answer(endpoint: string, status: number, body?: unknown): void {
    this.answers = { ...this.answers, [endpoint]: { status, body } };
  }

  answerWith(answerer: Answerer): void {
    this.answerer = answerer;
  }

  refuse(endpoint: string, status: number, reason: string): void {
    this.answer(endpoint, status, { reason });
  }

  hasTasks(tasks: ListedTask[]): void {
    this.answer("GET /tasks", 200, { today, tasks });
  }

  hasMilestones(milestones: MilestoneSummary[], looseOpenCount = 0): void {
    this.answer("GET /milestones", 200, { today, milestones, looseOpenCount });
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
    const received = {
      endpoint,
      body: text === "" ? null : JSON.parse(text),
      authorization: request.headers.get("Authorization"),
    };
    this.requests.push(received);
    if (this.isOffline) throw new TypeError("Failed to fetch");
    if (this.held.has(endpoint)) {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) return reject(signal.reason);
        signal?.addEventListener("abort", () => reject(signal.reason));
      });
    }
    const answer = this.answerer(received) ?? this.answers[endpoint];
    if (answer === undefined) throw new Error(`Sem resposta combinada para ${endpoint}`);
    const body = answer.body === undefined ? null : JSON.stringify(answer.body);
    return new Response(body, { status: answer.status });
  };
}

export const fakeApi = new FakeApi();
