import { Money } from "@prumo/shared/helpers/money";
import { ServiceBase } from "./_service.base";

const OTHER_DAY =
  /\b(ontem|anteontem|amanha|semana passada|mes passado|dia \d{1,2}|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/;

/** Números que aparecem na frase e não são dinheiro: dia do mês, data, horário e o app "99". */
const NOT_MONEY =
  /\bdia \d{1,2}\b|\d{1,2}\/\d{1,2}(\/\d{2,4})?|\b(as \d{1,2}(:\d{2})?|(no|na) 99)\b/g;

const WRITTEN_NUMBER = /(?<![\p{L}\d.,])\d+(?:\.\d{3})*(?:,\d{1,2})?(?![\p{L}\d])/gu;

/** Em minúsculas e sem acentos. */
function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/**
 * O que o código confere numa frase, ou num pedaço dela, por conta própria, qualquer que seja o motor
 * (chat.md, BR-C03 e BR-C05). É de propósito independente do motor: serve de rede de segurança para o
 * que ele devolver.
 */
export class PhraseService extends ServiceBase {
  /** A pessoa falou de um dia que não é hoje? Gasto é sempre gravado com a data de hoje. */
  mentionsAnotherDay(text: string): boolean {
    return OTHER_DAY.test(plain(text));
  }

  mentionsToday(text: string): boolean {
    return /\bhoje\b/.test(plain(text));
  }

  /** Os valores escritos em algarismos, em centavos, na ordem em que aparecem. */
  writtenAmounts(text: string): number[] {
    const moneyOnly = plain(text).replace(NOT_MONEY, " ");
    return (moneyOnly.match(WRITTEN_NUMBER) ?? [])
      .map((written) => Money.parse(written)?.cents ?? 0)
      .filter((amountInCents) => amountInCents > 0);
  }

  /**
   * Para cada gasto, na ordem em que foi dito: ele é de outro dia? O que a pessoa fala vale para os
   * gastos seguintes ("ontem gastei 20 e 10 num café") até ela falar em hoje.
   */
  saidOnAnotherDay(piecesInOrder: readonly string[]): boolean[] {
    let isTalkingAboutAnotherDay = false;
    return piecesInOrder.map((text) => {
      if (this.mentionsAnotherDay(text)) isTalkingAboutAnotherDay = true;
      else if (this.mentionsToday(text)) isTalkingAboutAnotherDay = false;
      return isTalkingAboutAnotherDay;
    });
  }

  /** Os valores da frase, tirando os dos trechos que o motor já disse não saber fazer. */
  amountsExpectedInCards(phrase: string, unsupportedPieces: readonly string[]): number[] {
    return this.withoutCovered(
      this.writtenAmounts(phrase),
      unsupportedPieces.flatMap((piece) => this.writtenAmounts(piece)),
    );
  }

  /** Tira da lista os valores já cobertos, um por um. */
  withoutCovered(amounts: readonly number[], covered: readonly number[]): number[] {
    const remaining = [...amounts];
    for (const amount of covered) {
      const position = remaining.indexOf(amount);
      if (position !== -1) remaining.splice(position, 1);
    }
    return remaining;
  }

  /**
   * A frase sem os trechos que não são gasto. O aviso de "outro dia" olha só o que é gasto: o
   * "amanhã" de uma tarefa não é motivo para desconfiar do gasto da mesma frase.
   */
  withoutPieces(phrase: string, pieces: readonly string[]): string {
    return pieces.reduce((text, piece) => text.replace(piece, " "), phrase);
  }
}
