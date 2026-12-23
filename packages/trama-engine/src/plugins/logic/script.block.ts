import { z } from "zod";
import { defineTreatment, failed, finished } from "../../kernel/block.ts";
import { flowDataSchema } from "../../model/data.ts";

/** Tratamento: uma função JavaScript da pessoa, que recebe os dados, trata e devolve. */
export const scriptBlock = defineTreatment({
  type: "script",
  family: "treatment",
  settings: z.object({
    /** Só o corpo: a assinatura é montada pelo motor e não se edita. */
    body: z.string(),
    /** O que saiu com os dados de exemplo; `null` se o código ainda não funciona. */
    sampleOutput: flowDataSchema.nullable(),
  }),
  initialSettings: { body: "", sampleOutput: null },
  ports: ["out"],
  needs: () => [],
  sampleOutput: (settings) => settings.sampleOutput,
  async run({ settings, input, argumentNames, tools }) {
    const outcome = await tools.scripts.run({ argumentNames, body: settings.body, input });
    return outcome.ok ? finished(outcome.output) : failed(outcome.reason, outcome.detail);
  },
});
