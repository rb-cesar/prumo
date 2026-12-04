import { Money } from "../../helpers/money";

const OTHER_DAY =
  /\b(ontem|anteontem|amanha|semana passada|mes passado|dia \d{1,2}|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/;

/** Números que aparecem na frase e não são dinheiro: dia do mês, data, horário e o app "99". */
const NOT_MONEY =
  /\bdia \d{1,2}\b|\d{1,2}\/\d{1,2}(\/\d{2,4})?|\b(as \d{1,2}(:\d{2})?|(no|na) 99)\b/g;

const WRITTEN_NUMBER = /(?<![\p{L}\d.,])\d+(?:\.\d{3})*(?:,\d{1,2})?(?![\p{L}\d])/gu;

/**
 * Uma frase, ou um pedaço dela, com o que o código confere por conta própria, qualquer que seja o
 * motor (chat.md, BR-C03 e BR-C05). É de propósito independente do motor: serve de rede de segurança
 * para o que ele devolver. Imutável.
 */
export class Phrase {
  /** Em minúsculas e sem acentos. */
  private readonly plainText: string;

  constructor(text: string) {
    this.plainText = text
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");
  }

  /** A pessoa falou de um dia que não é hoje? Gasto é sempre gravado com a data de hoje. */
  get mentionsAnotherDay(): boolean {
    return OTHER_DAY.test(this.plainText);
  }

  get mentionsToday(): boolean {
    return /\bhoje\b/.test(this.plainText);
  }

  /** Os valores escritos em algarismos, em centavos, na ordem em que aparecem. */
  get writtenAmounts(): number[] {
    const moneyOnly = this.plainText.replace(NOT_MONEY, " ");
    return (moneyOnly.match(WRITTEN_NUMBER) ?? [])
      .map((written) => Money.parse(written)?.cents ?? 0)
      .filter((amountInCents) => amountInCents > 0);
  }

  /**
   * Para cada gasto, na ordem em que foi dito: ele é de outro dia? O que a pessoa fala vale para os
   * gastos seguintes ("ontem gastei 20 e 10 num café") até ela falar em hoje.
   */
  static saidOnAnotherDay(piecesInOrder: readonly string[]): boolean[] {
    let isTalkingAboutAnotherDay = false;
    return piecesInOrder.map((text) => {
      const piece = new Phrase(text);
      if (piece.mentionsAnotherDay) isTalkingAboutAnotherDay = true;
      else if (piece.mentionsToday) isTalkingAboutAnotherDay = false;
      return isTalkingAboutAnotherDay;
    });
  }
}
