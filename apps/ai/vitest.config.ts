import { defineConfig } from "vitest/config";

/** Os testes de `treino/` são do `node:test`, rodados à parte (ver package.json). */
export default defineConfig({ test: { include: ["painel/**/*.test.ts"] } });
