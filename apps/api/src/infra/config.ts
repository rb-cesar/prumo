import { z } from "zod";

const configSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().positive().default(3000),
});

export type Config = { databaseUrl: string; port: number };

/** Lê a configuração. Se algo faltar, a API para ao ligar, dizendo o nome do que falta, nunca o valor. */
export function readConfig(environment: NodeJS.ProcessEnv): Config {
  const result = configSchema.safeParse(environment);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Configuração ausente ou inválida: ${names}. Veja apps/api/.env.example.`);
  }
  return { databaseUrl: result.data.DATABASE_URL, port: result.data.PORT };
}
