// O formato do plano deste experimento e o que conta como erro. Sem arquivo nem rede.

const ENVELOPES = [
  "Moradia",
  "Mercado",
  "Transporte",
  "Lazer",
  "Saúde",
  "Assinaturas",
  "Restaurantes",
];
const GOALS = ["Reserva de emergência", "Viagem de julho", "Notebook novo", "Curso de inglês"];
const nullable = (schema) => ({ anyOf: [schema, { type: "null" }] });
// O formato é travado: o modelo só consegue responder neste desenho.
export const planSchema = {
  type: "object",
  properties: {
    acoes: {
      type: "array",
      minItems: 1,
      maxItems: 5,
      items: {
        type: "object",
        properties: {
          trecho: { type: "string" },
          tipo: { enum: ["gasto", "entrada", "pendencia", "meta", "aporte"] },
          valor: nullable({ type: "number" }),
          envelope: nullable({ enum: ENVELOPES }),
          direcao: nullable({ enum: ["pagar", "receber"] }),
          quando: nullable({ type: "string" }),
          meta: nullable({ enum: GOALS }),
        },
        required: ["trecho", "tipo", "valor", "envelope", "direcao", "quando", "meta"],
      },
    },
  },
  required: ["acoes"],
};

const plain = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();

/** Quais campos importam em cada tipo, pelas regras do app. */
export function wrongFields(expected, got) {
  if (got === undefined) return ["acao-faltando"];
  const wrong = [];
  if (got.tipo !== expected.tipo) wrong.push("tipo");
  if ((got.valor ?? null) !== (expected.valor ?? null)) wrong.push("valor");
  if (expected.tipo === "gasto" && got.envelope !== expected.envelope) wrong.push("envelope");
  if (expected.tipo === "aporte" && got.meta !== expected.meta) wrong.push("meta");
  if (
    expected.tipo === "pendencia" &&
    expected.valor !== null &&
    got.direcao !== expected.direcao
  ) {
    wrong.push("direcao");
  }
  if (expected.tipo === "pendencia" || expected.tipo === "meta") {
    const wanted = plain(expected.quando);
    const said = plain(got.quando);
    const sameDay = wanted === "" ? said === "" : said !== "" && said.includes(wanted);
    if (!sameDay) wrong.push("quando");
  }
  return wrong;
}
