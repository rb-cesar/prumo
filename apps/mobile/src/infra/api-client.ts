import type { AppType } from "@prumo/api/app";
import { hc } from "hono/client";
import {
  AccessDeniedError,
  ApiUnavailableError,
  NotFoundError,
  ValidationError,
} from "../helpers/application-error";
import { useAccessStore } from "../stores/access.store";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

const bearerOf = (accessKey: string) => `Bearer ${accessKey}`;

async function reasonOf(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const hasReason = typeof body === "object" && body !== null && "reason" in body;
  return hasReason ? String(body.reason) : "unknown";
}

/** A resposta que não deu certo vira o erro que o app conhece. */
async function errorOf(response: Response): Promise<Error> {
  if (response.status >= 500) return new ApiUnavailableError();
  const reason = await reasonOf(response);
  return response.status === 404 ? new NotFoundError(reason) : new ValidationError(reason);
}

/** Todo pedido passa por aqui: leva a chave de acesso e só devolve a resposta que deu certo. */
async function fetchFromApi(
  input: string | URL | Request,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  const { accessKey, reject } = useAccessStore.getState();
  // Ao conferir uma chave nova, ela já vem no pedido.
  const usesStoredKey = !headers.has("Authorization");
  if (usesStoredKey && accessKey !== null) headers.set("Authorization", bearerOf(accessKey));

  const response = await fetch(input, { ...init, headers }).catch(() => {
    throw new ApiUnavailableError();
  });
  if (response.ok) return response;
  if (response.status !== 401) throw await errorOf(response);
  if (usesStoredKey && accessKey !== null) await reject(accessKey);
  throw new AccessDeniedError();
}

/** Os endereços da API, com os pedidos e as respostas conferidos pelo TypeScript. */
export const apiClient = hc<AppType>(API_URL, { fetch: fetchFromApi });

/** Pergunta se a API aceita uma chave que ainda não está em uso. */
export async function checkAccessKey(accessKey: string): Promise<void> {
  await apiClient.access.$get({}, { headers: { Authorization: bearerOf(accessKey) } });
}

/** BR-T08 e BR-H08: acerta os ciclos que acabaram. Pedir de novo não muda nada. */
export async function settleCycles(): Promise<void> {
  await apiClient.cycles.settle.$post();
}

/** Acorda a API, que dorme quando fica sem uso. Ninguém espera a resposta. */
export function wakeApi(): void {
  apiClient.health.$get().catch(() => {});
}
