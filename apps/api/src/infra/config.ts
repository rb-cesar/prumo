import { z } from "zod";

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
});

export type Config = { databaseUrl: string; port: number; timeZone: string };

/** Lê a configuração. Se algo faltar, a API para ao ligar, dizendo o nome do que falta, nunca o valor. */
export function readConfig(environment: NodeJS.ProcessEnv): Config {
  const result = configSchema.safeParse(environment);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Configuração ausente ou inválida: ${names}. Veja apps/api/.env.example.`);
  }
  const { DATABASE_URL, PORT, TIME_ZONE } = result.data;
  return { databaseUrl: DATABASE_URL, port: PORT, timeZone: TIME_ZONE };
}
