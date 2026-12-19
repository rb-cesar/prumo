import type { GoalResponse } from "@prumo/shared/schemas/goal.schema";
import { goalListOf } from "./goals";

type Answer = { status: number; body?: unknown };

/** Um pedido que o app fez. */
export type ApiRequest = {
  /** "POST /goals". */
  endpoint: string;
  body: unknown;
  authorization: string | null;
};

/** O que a API responde quando o teste não diz nada: está no ar, aceita a chave e não tem metas. */
const DEFAULT_ANSWERS: Record<string, Answer> = {
  "GET /health": { status: 200, body: { status: "ok" } },
  "GET /access": { status: 204 },
  "GET /goals": { status: 200, body: goalListOf([]) },
};

/**
 * Nos testes, fica no lugar da API (ver `setup.ts`): responde o que o teste mandar e anota o que foi
 * pedido. Um endereço sem resposta combinada falha, dizendo qual é.
 */
export class FakeApi {
  private answers: Record<string, Answer> = DEFAULT_ANSWERS;
  private isOffline = false;
  requests: ApiRequest[] = [];

  reset(): void {
    this.answers = DEFAULT_ANSWERS;
    this.isOffline = false;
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
    const answer = this.answers[endpoint];
    if (answer === undefined) throw new Error(`Sem resposta combinada para ${endpoint}`);
    const body = answer.body === undefined ? null : JSON.stringify(answer.body);
    return new Response(body, { status: answer.status });
  };
}

export const fakeApi = new FakeApi();
