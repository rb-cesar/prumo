import { z } from "zod";
import { defineInput, failed, finished } from "../../../kernel/block.ts";
import { flowDataSchema } from "../../../model/data.ts";
import { dailyStart, dayOf, timeOf } from "../../../model/moments.ts";

/** Trigger: todo dia, num horário, traz as linhas de uma planilha que o Prumo criou. */
export const sheetsTrigger = defineInput({
  type: "sheets-trigger",
  family: "input",
  settings: z.object({
    /** `null` enquanto a pessoa não escolheu. */
    spreadsheet: z.object({ id: z.string(), name: z.string() }).nullable(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalid-time"),
    /** As primeiras linhas de verdade, só na tela: não vão para o desenho guardado. */
    example: flowDataSchema.nullable().optional(),
  }),
  initialSettings: { spreadsheet: null, time: "08:00" },
  sample: { linhas: [{ Nome: "Mercado", Valor: 250 }], data: "2026-12-22", hora: "08:00" },
  sampleFrom: ({ example }) => example,
  bringsTask: false,
  startsNow: (_settings, now, timeZone) => ({
    data: dayOf(now, timeZone),
    hora: timeOf(now, timeZone),
  }),
  isIncomplete: ({ spreadsheet }) => spreadsheet === null,
  start(signal, { spreadsheet, time }, activeSince) {
    if (signal.kind !== "tick" || spreadsheet === null) return null;
    return dailyStart(signal.now, time, activeSince, signal.timeZone);
  },
  /** A planilha é lida quando o passo roda: se falhar, dá para tentar de novo. */
  async load({ settings, input, tools }) {
    const { spreadsheet } = settings;
    if (spreadsheet === null) return failed("invalid-data");
    const outcome = await tools.files.readRows(spreadsheet.id);
    if (outcome === "spreadsheet-not-found") return failed("spreadsheet-not-found");
    if (outcome === "not-allowed") return failed("files-not-allowed");
    if (outcome === "not-connected") return failed("files-not-connected");
    if ("tooMany" in outcome) {
      const detail = `A planilha tem ${outcome.tooMany} linhas; o limite é ${outcome.limit}.`;
      return failed("invalid-data", detail);
    }
    return finished({ ...input, linhas: outcome.rows });
  },
});
