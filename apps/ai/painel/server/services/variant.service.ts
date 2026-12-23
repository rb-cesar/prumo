// Gera variantes das frases de treino e cuida da revisão delas. As da prova nunca passam por aqui.
import { randomUUID } from "node:crypto";
import type { Phrase, RewriteStatus, Variant } from "../../shared/phrases.ts";
import { codeVariants, type Draft, keepsAnchors, leaks } from "../domain/variants.ts";
import type { Rewriter } from "../infra/rewriter.ts";
import type { PhraseRepository } from "../repositories/phrase.repository.ts";

const PER_PHRASE_BY_CODE = 15;
const PER_PHRASE_BY_AI = 5;

export class VariantService {
  private readonly repository: PhraseRepository;
  private readonly rewriter: Rewriter;
  private status: RewriteStatus = { running: false, done: 0, total: 0, rejected: 0, error: null };

  constructor(repository: PhraseRepository, rewriter: Rewriter) {
    this.repository = repository;
    this.rewriter = rewriter;
  }

  rewriteStatus(): RewriteStatus {
    return this.status;
  }

  /** Refaz as variantes por código. Como a resposta muda junto, já entram aprovadas. */
  generateByCode(): void {
    const exam = this.examPhrases();
    const made = this.trainingPhrases().flatMap((phrase, position) =>
      codeVariants(phrase, exam, PER_PHRASE_BY_CODE, position + 1).map((draft) =>
        this.variant(phrase, draft, "codigo"),
      ),
    );
    const kept = this.repository.variants().filter((variant) => variant.origin !== "codigo");
    this.repository.saveVariants([...kept, ...made]);
  }

  /** Demora: roda em segundo plano. Só frases de um item, e que ainda não foram reescritas. */
  rewriteWithAi(): void {
    if (this.status.running) return;
    const rewritten = new Set(
      this.repository.variants().flatMap((v) => (v.origin === "ia" ? [v.phraseId] : [])),
    );
    const pending = this.trainingPhrases().filter(
      (phrase) => phrase.itens.length === 1 && !rewritten.has(phrase.id),
    );
    this.status = { running: true, done: 0, total: pending.length, rejected: 0, error: null };
    void this.rewriteAll(pending);
  }

  /** Descarta as recusadas na amostra e, se a pessoa mandar, aprova o resto. */
  review(discard: string[], approveRest: boolean): void {
    const discarded = new Set(discard);
    this.repository.saveVariants(
      this.repository
        .variants()
        .filter((variant) => !discarded.has(variant.id))
        .map((variant) => (approveRest ? { ...variant, status: "aprovada" } : variant)),
    );
  }

  private async rewriteAll(phrases: Phrase[]): Promise<void> {
    try {
      for (const phrase of phrases) {
        const made = await this.rewritesOf(phrase);
        // Se a frase mudou enquanto a IA escrevia, o que ela fez já não vale.
        if (this.trainingPhrases().some((p) => JSON.stringify(p) === JSON.stringify(phrase))) {
          this.repository.saveVariants([...this.repository.variants(), ...made]);
        }
        this.status = { ...this.status, done: this.status.done + 1 };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.status = { ...this.status, error: message };
    }
    this.status = { ...this.status, running: false };
  }

  private async rewritesOf(phrase: Phrase): Promise<Variant[]> {
    const [item] = phrase.itens;
    if (!item) return [];
    const exam = this.examPhrases();
    const seen = new Set([phrase.frase.toLowerCase()]);
    const made: Variant[] = [];
    for (const frase of await this.rewriter.rewrite(phrase.frase, PER_PHRASE_BY_AI)) {
      const isNew = frase.trim() !== "" && !seen.has(frase.toLowerCase());
      seen.add(frase.toLowerCase());
      const passes =
        isNew &&
        keepsAnchors(phrase.frase, frase) &&
        !leaks(frase, exam) &&
        (await this.rewriter.sameMeaning(phrase.frase, frase));
      if (!passes) {
        this.status = { ...this.status, rejected: this.status.rejected + 1 };
        continue;
      }
      const draft = { hoje: phrase.hoje, frase, itens: [{ ...item, sourceText: frase }] };
      made.push(this.variant(phrase, draft, "ia"));
    }
    return made;
  }

  private variant(phrase: Phrase, draft: Draft, origin: Variant["origin"]): Variant {
    const status = origin === "codigo" ? "aprovada" : "por-revisar";
    return { ...draft, id: randomUUID(), phraseId: phrase.id, origin, status };
  }

  private trainingPhrases(): Phrase[] {
    return this.repository.phrases().filter((phrase) => phrase.use === "treino");
  }

  private examPhrases(): string[] {
    return this.repository
      .phrases()
      .filter((phrase) => phrase.use === "prova")
      .map((phrase) => phrase.frase);
  }
}
