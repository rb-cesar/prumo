import type { AppType } from "@prumo/api/app";
import { hc } from "hono/client";
import {
  AccessDeniedError,
  ApiUnavailableError,
  NotFoundError,
  ValidationError,
} from "../helpers/application-error";
import { useAccessStore } from "../stores/access.store";

/** A API publicada; para usar outra, defina `EXPO_PUBLIC_API_URL` ao abrir o app. */
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "https://prumo-api.sd98d6fc0e5.workers.dev";

export const bearerOf = (accessKey: string) => `Bearer ${accessKey}`;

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
export async function fetchFromApi(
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
