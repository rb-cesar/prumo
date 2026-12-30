// A API do painel. Escuta só em 127.0.0.1 e recusa o que vier de outra página aberta no navegador.
import { existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { type PanelDto, RUN_KINDS, type RunKind, type RunLogDto } from "../../shared/run.ts";
import { toRunDto } from "../mappers/run.mapper.ts";
import type { PhraseRepository } from "../repositories/phrase.repository.ts";
import type { RunRecord, RunRepository } from "../repositories/run.repository.ts";
import type { PhraseService } from "../services/phrase.service.ts";
import {
  MissingSetupError,
  NotResumableError,
  RunInProgressError,
  type RunService,
} from "../services/run.service.ts";
import type { VariantService } from "../services/variant.service.ts";
import { createDataRoutes } from "./data-routes.ts";

export type RouterDependencies = {
  service: RunService;
  repository: RunRepository;
  phraseService: PhraseService;
  phraseRepository: PhraseRepository;
  variantService: VariantService;
  readPanelExtras: () => Omit<PanelDto, "runs">;
  webFolder: string;
  port: number;
};

const LOG_TAIL = 20_000;
const MAX_BODY = 200_000;
const RUN_ROUTE =
  /^\/api\/runs\/(\d{14}-(?:ensaio|ensaio-longo|treino))\/(log|parar|pausar|continuar)$/;
const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
};

export function createRouter(dependencies: RouterDependencies) {
  const { service, repository, readPanelExtras, webFolder, port } = dependencies;
  const handleData = createDataRoutes(dependencies);
  const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];

  /** Confere o endereço (contra DNS rebinding) e, no que muda algo, a origem e o formato. */
  const isAllowed = (request: IncomingMessage) => {
    const { host, origin } = request.headers;
    if (!host || !hosts.includes(host)) return false;
    if (request.method === "GET") return true;
    const sameOrigin = origin === undefined || origin === `http://${host}`;
    return sameOrigin && request.headers["content-type"] === "application/json";
  };

  const sendJson = (response: ServerResponse, status: number, body: unknown) => {
    response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify(body));
  };

  const sendFile = (response: ServerResponse, path: string) => {
    const root = resolve(webFolder);
    const file = resolve(join(root, path === "/" ? "index.html" : path));
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
      return sendJson(response, 404, { error: "Não encontrado." });
    }
    const type = CONTENT_TYPES[extname(file)] ?? "application/octet-stream";
    response.writeHead(200, { "Content-Type": type });
    response.end(readFileSync(file));
  };

  const startRun = async (request: IncomingMessage, response: ServerResponse) => {
    const order = readOrder(await readBody(request));
    if (!order) return sendJson(response, 400, { error: "Tipo de run inválido." });
    answerWithRun(response, () => service.start(order.kind, order.crud));
  };

  /** O que impede de rodar vira recusa com o motivo. */
  const answerWithRun = (response: ServerResponse, launch: () => RunRecord) => {
    try {
      sendJson(response, 201, toRunDto(launch(), repository));
    } catch (error) {
      const known = [RunInProgressError, MissingSetupError, NotResumableError].some(
        (refusal) => error instanceof refusal,
      );
      if (!known) throw error;
      sendJson(response, 409, { error: (error as Error).message });
    }
  };

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    if (!isAllowed(request)) return sendJson(response, 403, { error: "Recusado." });
    const { pathname } = new URL(request.url ?? "/", "http://painel");
    const route = `${request.method} ${pathname}`;

    if (route === "GET /api/painel") {
      const runs = repository.list().map((run) => toRunDto(run, repository));
      return sendJson(response, 200, { runs, ...readPanelExtras() } satisfies PanelDto);
    }
    if (route === "POST /api/runs") return startRun(request, response);
    const data = await handleData(route, () => readBody(request));
    if (data) return sendJson(response, data.status, data.body);

    const [, id, action] = RUN_ROUTE.exec(pathname) ?? [];
    if (id && action === "log" && request.method === "GET") {
      const log: RunLogDto = { text: repository.readLog(id, LOG_TAIL) };
      return sendJson(response, 200, log);
    }
    if (id && action === "parar" && request.method === "POST") {
      return service.stop(id)
        ? sendJson(response, 202, {})
        : sendJson(response, 409, { error: "Esse run não está rodando." });
    }
    if (id && action === "pausar" && request.method === "POST") {
      return service.pause(id)
        ? sendJson(response, 202, {})
        : sendJson(response, 409, { error: "Esse run não está rodando." });
    }
    if (id && action === "continuar" && request.method === "POST") {
      return answerWithRun(response, () => service.resume(id));
    }
    if (request.method === "GET") return sendFile(response, pathname);
    sendJson(response, 404, { error: "Não encontrado." });
  };

  return (request: IncomingMessage, response: ServerResponse) => {
    handle(request, response).catch((error) => {
      console.error(error);
      sendJson(response, 500, { error: "Falha no painel. Veja o terminal." });
    });
  };
}

async function readBody(request: IncomingMessage): Promise<string> {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY) return "";
  }
  return body;
}

function readOrder(body: string): { kind: RunKind; crud: boolean } | null {
  try {
    const { kind, crud } = JSON.parse(body);
    const known = RUN_KINDS.find((one) => one === kind);
    return known ? { kind: known, crud: crud === true } : null;
  } catch {
    return null;
  }
}
