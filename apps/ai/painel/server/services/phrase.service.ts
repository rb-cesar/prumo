// Traz as frases do chat, guarda a conferência e separa o que é prova do que é treino.
import type { Phrase } from "../../shared/phrases.ts";
import { phraseFromChat } from "../domain/chat-phrases.ts";
import { examCases } from "../domain/exam.ts";
import { leaks } from "../domain/variants.ts";
import type { ChatSource } from "../infra/chat-source.ts";
import type { PhraseRepository } from "../repositories/phrase.repository.ts";

const sameText = (frase: string) => frase.trim().toLowerCase().replace(/\s+/g, " ");

export class PhraseService {
  private readonly repository: PhraseRepository;
  private readonly source: ChatSource;

  constructor(repository: PhraseRepository, source: ChatSource) {
    this.repository = repository;
    this.source = source;
  }

  /** Só entra o que ainda não está aqui: o que já foi conferido não é mexido. */
  async import(): Promise<number> {
    const incoming = await this.source();
    const phrases = this.repository.phrases();
    const known = new Set(phrases.flatMap((phrase) => [phrase.id, sameText(phrase.frase)]));
    const added: Phrase[] = [];
    for (const entry of incoming) {
      if (known.has(entry.id) || known.has(sameText(entry.phrase))) continue;
      known.add(sameText(entry.phrase));
      added.push(phraseFromChat(entry));
    }
    this.repository.savePhrases([...phrases, ...added]);
    return added.length;
  }

  /** Mudar a frase apaga as variantes dela, que saíram do gabarito antigo. */
  review(id: string, change: Pick<Phrase, "itens" | "use">): boolean {
    const phrases = this.repository.phrases();
    if (!phrases.some((phrase) => phrase.id === id)) return false;
    this.repository.savePhrases(
      phrases.map((phrase) => (phrase.id === id ? { ...phrase, ...change, hint: null } : phrase)),
    );
    this.repository.saveVariants(
      this.repository.variants().filter((variant) => variant.phraseId !== id),
    );
    return true;
  }

  /** O que o treino recebe: nada da prova, nem parecido com ela. */
  datasets() {
    const phrases = this.repository.phrases();
    const exam = phrases.filter((phrase) => phrase.use === "prova");
    const examPhrases = exam.map((phrase) => phrase.frase);
    const training = [
      ...phrases.filter((phrase) => phrase.use === "treino"),
      ...this.repository.variants().filter((variant) => variant.status === "aprovada"),
    ]
      .filter(({ frase }) => !leaks(frase, examPhrases))
      .map(({ hoje, frase, itens }) => ({ hoje, frase, itens }));
    return { training, exam: examCases(exam) };
  }
}
