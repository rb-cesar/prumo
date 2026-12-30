import { z } from "zod";
import type { AiSettings } from "./chat-engines/create-plan-drafter.ts";
import type { GoogleSettings } from "./google/google-calendar-api.ts";

/** `true` para um fuso que existe, como `America/Sao_Paulo`. */
function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const configSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().positive().default(3000),
  /** O fuso da pessoa: é ele que diz que dia é hoje. */
  TIME_ZONE: z.string().refine(isTimeZone).default("America/Sao_Paulo"),
  /** Sem AI_URL, o chat usa só as regras. */
  AI_URL: z.url({ protocol: /^https?$/ }).optional(),
  AI_API_KEY: z.string().min(1).optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  /** Sem os dois, a Agenda do Google fica indisponível. */
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
});

export type Config = {
  databaseUrl: string;
  port: number;
  timeZone: string;
  ai: AiSettings | null;
  google: GoogleSettings | null;
};

/** Falha na subida dizendo o que falta, sem mostrar o valor. */
export function readConfig(environment: NodeJS.ProcessEnv): Config {
  const filled = Object.fromEntries(
    Object.entries(environment).filter(([, value]) => value !== ""),
  );
  const result = configSchema.safeParse(filled);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Configuração ausente ou inválida: ${names}. Veja apps/api/.env.example.`);
  }
  const { DATABASE_URL, PORT, TIME_ZONE, AI_URL, AI_API_KEY, AI_TIMEOUT_MS } = result.data;
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = result.data;
  return {
    databaseUrl: DATABASE_URL,
    port: PORT,
    google:
      clientId === undefined || clientSecret === undefined ? null : { clientId, clientSecret },
    timeZone: TIME_ZONE,
    ai:
      AI_URL === undefined
        ? null
        : { url: AI_URL, apiKey: AI_API_KEY ?? null, timeoutInMs: AI_TIMEOUT_MS },
  };
}
