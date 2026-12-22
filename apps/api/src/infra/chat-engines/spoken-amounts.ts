import { blank } from "./rules-text.ts";

const AMOUNT =
  /(?:r\$ ?)?(?<![\p{L}\d.,])\d+(?:\.\d{3})*(?:,\d{1,2})?(?![\p{L}\d])(?: ?(?:reais|real|conto|contos|pila))?/gu;

/** Trechos com número que não é dinheiro. */
const NOT_MONEY =
  /\bdia \d{1,2}\b|\d{1,2}\/\d{1,2}(\/\d{2,4})?|\b(as \d{1,2}(:\d{2})?|(no|na) 99)\b/g;

export type FoundAmount = {
  start: number;
  end: number;
  amountInCents: number;
  isMarkedAsMoney: boolean;
};

function findAmounts(plainPiece: string): FoundAmount[] {
  const searchable = blank(plainPiece, NOT_MONEY);
  return [...searchable.matchAll(AMOUNT)].map((match) => {
    const [written] = match;
    const digits = written
      .replace(/[^\d.,]/g, "")
      .replace(/\./g, "")
      .replace(",", ".");
    const saysCurrency = /r\$|reais|real|conto|pila/.test(written);
    const comesAfterPor = /\bpor $/.test(searchable.slice(0, match.index));
    return {
      start: match.index,
      end: match.index + written.length,
      amountInCents: Math.round(Number(digits) * 100),
      isMarkedAsMoney: saysCurrency || comesAfterPor,
    };
  });
}

/** Os valores em dinheiro ditos em um pedaço da frase, já sem acento e em minúsculas. */
export class SpokenAmounts {
  private readonly plainPiece: string;
  private readonly found: FoundAmount[];

  constructor(plainPiece: string) {
    this.plainPiece = plainPiece;
    this.found = findAmounts(plainPiece);
  }

  get count(): number {
    return this.found.length;
  }

  get startsThePiece(): boolean {
    return this.found[0]?.start === 0;
  }

  /** O pedaço com os números apagados, para ver que outras palavras há. */
  get textAround(): string {
    return blank(this.plainPiece, AMOUNT);
  }

  /** O valor do gasto. Com mais de um candidato e nenhum claro ("2 de 30"), não escolhe. */
  get chosen(): FoundAmount | null {
    const marked = this.found.filter((amount) => amount.isMarkedAsMoney);
    const candidates = marked.length > 0 ? marked : this.found;
    const [only] = candidates;
    return candidates.length === 1 && only !== undefined && only.amountInCents > 0 ? only : null;
  }
}
