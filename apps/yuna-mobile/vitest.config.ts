import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/* Os testes daqui são do código puro (mappers): não carregam o React Native. */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
