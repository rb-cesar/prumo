/*
 * Acha tarefas e milestones por uma frase curta, por regras (sem IA): o nome, um dia ou a situação.
 */

import { addDays, parseIsoDate } from "@prumo/shared/helpers/iso-date";
import type { ChatLookupMode, ChatTarget, FoundItem } from "@prumo/shared/schemas/chat.schema";

export type Searchable = FoundItem & {
  title: string;
  dueDate: string | null;
  isClosed: boolean;
  amountInCents: number | null;
};

const MOST_RESULTS = 20;

/** Palavras que não fazem parte de nome nenhum: artigos, preposições e o próprio pedido. */
const IGNORED_WORDS = new Set(
  (
    "a o as os um uma uns umas de do da dos das no na nos nas em com por e ou que se me eu " +
    "meu minha meus minhas para pra ao aos tarefa tarefas milestone milestones marco marcos " +
    "tenho tem ver mostra mostre mostrar lista liste listar busca busque buscar procura " +
    "procure procurar pesquisa pesquise pesquisar edita edite editar muda mude mudar altera " +
    "altere alterar apaga apague apagar exclui exclua excluir remove remova remover deleta " +
    "delete deletar deleta adia adie remarca remarque renomeia renomeie quais qual quero tudo todas todos"
  ).split(" "),
);

const WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

const CLOSED_WORDS = /\b(concluidas?|feitas?|pagas?|fechadas?)\b/;
const LATE_WORDS = /\batrasad[ao]s?\b/;
const DAY_WORDS = new RegExp(
  `\\b(hoje|amanha|ontem|dia (\\d{1,2})|(${WEEKDAYS.join("|")})(-feira| feira)?)\\b`,
);

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

const wordsOf = (text: string) => plain(text).match(/[a-z0-9]+/g) ?? [];

/** O próximo dia com este número, a contar de hoje. */
function nextDayOfMonth(day: number, today: string): string | null {
  for (let ahead = 0; ahead < 62; ahead += 1) {
    const date = addDays(today, ahead);
    if (parseIsoDate(date).getUTCDate() === day) return date;
  }
  return null;
}

function dayOf(match: RegExpMatchArray, today: string): string | null {
  const [, said, dayNumber, weekday] = match;
  if (said === "hoje") return today;
  if (said === "amanha") return addDays(today, 1);
  if (said === "ontem") return addDays(today, -1);
  if (dayNumber !== undefined) return nextDayOfMonth(Number(dayNumber), today);
  const ahead = (WEEKDAYS.indexOf(weekday as string) - parseIsoDate(today).getUTCDay() + 7) % 7;
  return addDays(today, ahead);
}

/* Só o verbo no começo e dando uma ordem: "preciso apagar as luzes" continua sendo uma tarefa. */
const REQUESTS: Array<[ChatLookupMode, RegExp]> = [
  ["delete", /^(apaga|apague|exclui|exclua|remove|remova|deleta|delete)\b/],
  ["edit", /^(muda|mude|altera|altere|edita|edite|adia|adie|remarca|remarque|renomeia|renomeie)\b/],
  ["find", /^(pesquisa|pesquise|procura|procure|mostra|mostre|lista|liste|quais)\b/],
];

/** Sem a IA, é o verbo que diz se a frase pede para achar, mudar ou apagar. `null`: é para criar. */
export function lookupModeOf(phrase: string): ChatLookupMode | null {
  const said = plain(phrase)
    .trim()
    .replace(/^por favor,? /, "");
  return REQUESTS.find(([, verb]) => verb.test(said))?.[0] ?? null;
}

/** Plural simples: "contas" acha "conta". */
const stemOf = (word: string) => (word.length > 3 ? word.replace(/s$/, "") : word);

export function findByPhrase(
  items: readonly Searchable[],
  phrase: string,
  mode: ChatLookupMode,
  today: string,
): FoundItem[] {
  let rest = plain(phrase);
  // "muda o dentista para quinta": o dia novo não serve para achar a tarefa.
  if (mode === "edit") {
    rest = rest.replace(new RegExp(`\\b(para|pra) (o |a )?${DAY_WORDS.source}.*$`), " ");
  }
  const dayMatch = rest.match(DAY_WORDS);
  const day = dayMatch === null ? null : dayOf(dayMatch, today);
  const onlyClosed = CLOSED_WORDS.test(rest);
  const onlyLate = LATE_WORDS.test(rest);
  const words = searchWords(
    rest.replace(DAY_WORDS, " ").replace(CLOSED_WORDS, " ").replace(LATE_WORDS, " "),
  );

  const hasFilter = day !== null || onlyClosed || onlyLate;
  // Sem nada que identifique, só a pesquisa mostra o que está aberto.
  if (words.length === 0 && !hasFilter && mode !== "find") return [];
  return ranked(items, { words, day, onlyClosed, onlyLate, amountInCents: null }, today);
}

/** A mesma busca, com o que a IA tirou da frase. */
export function findByTarget(
  items: readonly Searchable[],
  target: ChatTarget,
  mode: ChatLookupMode,
  today: string,
): FoundItem[] {
  const words = searchWords(target.name);
  const { date: day, amountInCents } = target;
  // "aberta" e "feita" só filtram a pesquisa: ao mudar, a frase costuma dizer como deve ficar.
  const onlyClosed = mode === "find" && target.status === "done";
  const onlyLate = mode === "find" && target.status === "late";
  const hasFilter = day !== null || onlyClosed || onlyLate || amountInCents !== null;
  if (words.length === 0 && !hasFilter && mode !== "find") return [];
  const ofType = items.filter((item) => target.type === null || item.type === target.type);
  return ranked(ofType, { words, day, onlyClosed, onlyLate, amountInCents }, today);
}

function searchWords(text: string): string[] {
  return wordsOf(text)
    .filter((word) => !IGNORED_WORDS.has(word))
    .map(stemOf);
}

type Criteria = {
  words: string[];
  day: string | null;
  onlyClosed: boolean;
  onlyLate: boolean;
  amountInCents: number | null;
};

function ranked(
  items: readonly Searchable[],
  { words, day, onlyClosed, onlyLate, amountInCents }: Criteria,
  today: string,
): FoundItem[] {
  const openOnly = !onlyClosed && words.length === 0 && amountInCents === null;
  const scored = items
    .filter((item) => day === null || item.dueDate === day)
    .filter((item) => amountInCents === null || item.amountInCents === amountInCents)
    .filter((item) => !onlyClosed || item.isClosed)
    .filter(
      (item) => !onlyLate || (!item.isClosed && item.dueDate !== null && item.dueDate < today),
    )
    .filter((item) => !openOnly || !item.isClosed)
    .map((item) => {
      const titleWords = wordsOf(item.title);
      const score = words.filter((word) =>
        titleWords.some((titleWord) => titleWord.startsWith(word)),
      ).length;
      return { item, score };
    });
  const best = Math.max(0, ...scored.map(({ score }) => score));
  if (words.length > 0 && best === 0) return [];

  return scored
    .filter(({ score }) => score === best)
    .sort((one, other) => Number(one.item.isClosed) - Number(other.item.isClosed))
    .slice(0, MOST_RESULTS)
    .map(({ item: { type, id } }) => ({ type, id }));
}
