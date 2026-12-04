// Experimento: o que o código do app resolve sozinho, sem depender do modelo.
const plain = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

const WHEN =
  /\b(depois de amanha|amanha|hoje|semana que vem|mes que vem|dia \d{1,2}|segunda|terca|quarta|quinta|sexta|sabado|domingo|ate (?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))\b/;

const ENVELOPE_WORDS = {
  Moradia: /\b(aluguel|condominio|conta de luz|conta de agua)\b/,
  Mercado: /\b(mercado|supermercado|padaria|feira|pao|hortifruti|acougue)\b/,
  Transporte:
    /\b(uber|99|gasolina|combustivel|abasteci|onibus|metro|estacionamento|carro|oficina|pedagio)\b/,
  Lazer: /\b(cinema|show|jogo|bar|parque|ingresso|boliche)\b/,
  Saúde: /\b(remedio|farmacia|medico|dentista|consulta|exame)\b/,
  Assinaturas: /\b(streaming|assinei|assinatura|nuvem|netflix|spotify)\b/,
  Restaurantes: /\b(almoco|almocei|jantar|jantei|delivery|cafe|pizza|lanche|restaurante|ifood)\b/,
};

const GOAL_WORDS = {
  "Reserva de emergência": /\breserva\b/,
  "Viagem de julho": /\bviagem\b/,
  "Notebook novo": /\bnotebook\b/,
  "Curso de inglês": /\bcurso\b/,
};

const SAVING_VERB = /\b(guard\w+|separ\w+|poe|pus|bota\w*|coloc\w+|manda|mandei|junta)\b/;
const NEW_GOAL = /\b(quero juntar|meta de|criar? uma meta|preciso juntar)\b/;
const TO_RECEIVE = /\b(vou receber|vai me pagar|me deve|tenho (?:\w+ )?para receber)\b/;
const TO_DO =
  /\b(preciso|tenho que|tem o|lembr\w+|vence|vou|renovar|cancelar|marcar de|cria\w* uma tarefa|pendencia)\b/;
const ALREADY_CAME_IN = /\b(recebi|caiu|entrou|vendi|me mandou|me pagou|reembolso|salario)\b/;
const ALREADY_SPENT =
  /\b(paguei|gastei|comprei|fui|assinei|almocei|jantei|abasteci|custou|deu|peguei|pinguei|fiz)\b/;

const first = (table, text) => Object.keys(table).find((key) => table[key].test(text)) ?? null;

/** O tipo quando a própria frase deixa claro; `null` quando não dá para saber. */
function typeFrom(text) {
  if (NEW_GOAL.test(text)) return "meta";
  if (TO_RECEIVE.test(text)) return "pendencia";
  if (SAVING_VERB.test(text) && first(GOAL_WORDS, text) !== null) return "aporte";
  if (TO_DO.test(text)) return "pendencia";
  if (ALREADY_CAME_IN.test(text)) return "entrada";
  if (ALREADY_SPENT.test(text)) return "gasto";
  return null;
}

/** O valor escrito em algarismos, ignorando o número de "dia 10" e o "99" do app de corrida. */
function numberFrom(text) {
  const withoutDays = text.replace(/\bdia \d{1,2}\b/g, " ");
  const found = withoutDays.match(/\d+(?:\.\d{3})*(?:,\d{1,2})?/);
  return found === null ? null : Number(found[0].replaceAll(".", "").replace(",", "."));
}

const saysNumberInWords = (text) =>
  /\b(mil|cem|cento|duzentos|trezentos|quinhentos|cinquenta|vinte|trinta|dez)\b/.test(text);

/** Monta a ação juntando o que o texto deixa claro com o palpite do modelo (`guess`). */
export function applyRules(guess, segment) {
  const text = plain(segment);
  let type = typeFrom(text) ?? guess?.tipo ?? "gasto";
  // Sem o nome de uma meta na frase, não existe aporte.
  if (type === "aporte" && first(GOAL_WORDS, text) === null) type = "gasto";

  const written = numberFrom(text);
  const value = written ?? (saysNumberInWords(text) ? (guess?.valor ?? null) : null);
  const whenMatch = text.match(WHEN);
  const keepsWhen = type === "pendencia" || type === "meta";

  return {
    tipo: type,
    valor: value,
    envelope: type === "gasto" ? (first(ENVELOPE_WORDS, text) ?? guess?.envelope ?? null) : null,
    direcao:
      type === "pendencia" && value !== null ? (TO_RECEIVE.test(text) ? "receber" : "pagar") : null,
    quando: keepsWhen && whenMatch !== null ? whenMatch[1].replace(/^ate /, "") : null,
    meta: type === "aporte" ? first(GOAL_WORDS, text) : null,
  };
}

/** Separa a frase em pedaços sem IA: corta em ",", " e " quando o pedaço seguinte começa outra coisa. */
export function splitWithoutModel(phrase) {
  const startsSomethingElse =
    /(?:,| e )\s*(?=(?:ja |e )?(?:preciso|tenho que|guard|separ|marquei|paguei|gastei|comprei|recebi|\d+(?:,\d+)? (?:num|no|na|de)\b|delivery|uber))/;
  return plain(phrase)
    .split(new RegExp(startsSomethingElse, "g"))
    .map((piece) => piece.trim())
    .filter(Boolean);
}
