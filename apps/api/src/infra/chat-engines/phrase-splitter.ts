import { LOOSE_WORDS, OTHER_INTENT, plain, SPENDING_VERB, TASK_INTENT } from "./rules-text.ts";
import { SpokenAmounts } from "./spoken-amounts.ts";

/**
 * Corta a frase em um pedaço por gasto. Um corte só vale se o pedaço se sustenta: tem verbo de gasto,
 * ou tem valor e mais alguma palavra. Senão ele fica junto do anterior ("pão e leite por 12").
 */
export class PhraseSplitter {
  private readonly phrase: string;

  constructor(phrase: string) {
    this.phrase = phrase;
  }

  get pieces(): string[] {
    const { phrase } = this;
    const plainPhrase = plain(phrase);
    const separators = [...plainPhrase.matchAll(/\s*(?:;|\n|\.(?!\d)|,(?!\d)|\se\s)\s*/g)];

    const ranges: Array<{ start: number; end: number; followsAnd: boolean }> = [];
    let start = 0;
    let followsAnd = false;
    for (const separator of separators) {
      ranges.push({ start, end: separator.index, followsAnd });
      start = separator.index + separator[0].length;
      followsAnd = separator[0].trim() === "e";
    }
    ranges.push({ start, end: phrase.length, followsAnd });

    /** "comprei pão e leite por 12": o "e" liga duas coisas da mesma compra. */
    const completesThePurchase = (
      previous: { start: number; end: number },
      range: { start: number; end: number; followsAnd: boolean },
    ) => {
      const before = plainPhrase.slice(previous.start, previous.end);
      const piece = plainPhrase.slice(range.start, range.end);
      return (
        range.followsAnd &&
        new SpokenAmounts(before).count === 0 &&
        !SPENDING_VERB.test(piece) &&
        !TASK_INTENT.test(piece) &&
        !new SpokenAmounts(piece).startsThePiece
      );
    };

    const standsAlone = ({ start, end }: { start: number; end: number }) => {
      const piece = plainPhrase.slice(start, end);
      if (SPENDING_VERB.test(piece)) return true;
      const amounts = new SpokenAmounts(piece);
      const otherWords = amounts.textAround
        .split(/\s+/)
        .filter((word) => word !== "" && !LOOSE_WORDS.has(word));
      return (amounts.count > 0 && otherWords.length > 0) || OTHER_INTENT.test(piece);
    };

    const joined: Array<{ start: number; end: number; isComplete: boolean }> = [];
    for (const range of ranges.filter(({ start, end }) => end > start)) {
      const previous = joined.at(-1);
      const isComplete = standsAlone(range);
      if (previous === undefined) joined.push({ ...range, isComplete });
      else if (!isComplete || !previous.isComplete || completesThePurchase(previous, range)) {
        previous.end = range.end;
        previous.isComplete = previous.isComplete || isComplete;
      } else joined.push({ ...range, isComplete });
    }
    return joined.map(({ start, end }) => phrase.slice(start, end).trim()).filter(Boolean);
  }
}
