/**
 * O que o código confere na frase por conta própria, qualquer que seja o motor (chat.md, BR-C03 e
 * BR-C05). É de propósito independente do motor: serve de rede de segurança para o que ele devolver.
 */

import { Money } from "../../../shared/finance/domain/money";

const OTHER_DAY =
  /\b(ontem|anteontem|amanha|semana passada|mes passado|dia \d{1,2}|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/;

/** Números que aparecem na frase e não são dinheiro: dia do mês, data, horário e o app "99". */
const NOT_MONEY =
  /\bdia \d{1,2}\b|\d{1,2}\/\d{1,2}(\/\d{2,4})?|\b(as \d{1,2}(:\d{2})?|(no|na) 99)\b/g;

const WRITTEN_NUMBER = /(?<![\p{L}\d.,])\d+(?:\.\d{3})*(?:,\d{1,2})?(?![\p{L}\d])/gu;

function withoutAccents(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/** A pessoa falou de um dia que não é hoje? Gasto é sempre gravado com a data de hoje. */
export function mentionsAnotherDay(text: string): boolean {
  return OTHER_DAY.test(withoutAccents(text));
}

export function mentionsToday(text: string): boolean {
  return /\bhoje\b/.test(withoutAccents(text));
}

/**
 * Para cada gasto, na ordem em que foi dito: ele é de outro dia? O que a pessoa fala vale para os
 * gastos seguintes ("ontem gastei 20 e 10 num café") até ela falar em hoje.
 */
export function saidOnAnotherDay(piecesInOrder: readonly string[]): boolean[] {
  let isTalkingAboutAnotherDay = false;
  return piecesInOrder.map((piece) => {
    if (mentionsAnotherDay(piece)) isTalkingAboutAnotherDay = true;
    else if (mentionsToday(piece)) isTalkingAboutAnotherDay = false;
    return isTalkingAboutAnotherDay;
  });
}

/** Os valores escritos em algarismos, em centavos, na ordem em que aparecem. */
export function amountsWrittenIn(text: string): number[] {
  const moneyOnly = withoutAccents(text).replace(NOT_MONEY, " ");
  return (moneyOnly.match(WRITTEN_NUMBER) ?? [])
    .map((written) => Money.parse(written)?.cents ?? 0)
    .filter((amountInCents) => amountInCents > 0);
}
