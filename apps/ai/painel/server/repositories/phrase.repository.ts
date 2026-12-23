// As frases são pessoais: ficam em arquivos neste PC, fora do repositório.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Phrase, Variant } from "../../shared/phrases.ts";

export class PhraseRepository {
  private readonly folder: string;

  constructor(folder: string) {
    this.folder = folder;
  }

  phrases(): Phrase[] {
    return this.read("frases.json");
  }

  variants(): Variant[] {
    return this.read("variantes.json");
  }

  savePhrases(phrases: Phrase[]): void {
    this.write("frases.json", phrases);
  }

  saveVariants(variants: Variant[]): void {
    this.write("variantes.json", variants);
  }

  private read<Entry>(name: string): Entry[] {
    const file = join(this.folder, name);
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  }

  private write(name: string, entries: unknown[]): void {
    mkdirSync(this.folder, { recursive: true });
    writeFileSync(join(this.folder, name), JSON.stringify(entries, null, 2));
  }
}
