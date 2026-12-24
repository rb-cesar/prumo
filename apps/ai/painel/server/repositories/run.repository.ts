// Cada run é uma pasta: run.json, saida.log e o que os scripts gravarem.
import {
  appendFileSync,
  closeSync,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { RunKind, RunStatus } from "../../shared/run.ts";
import { CHECKPOINT_FILES, PAUSE_FILE } from "../domain/pipeline.ts";

export type RunRecord = {
  id: string;
  kind: RunKind;
  /** Os runs antigos não têm o campo: eram só de criar. */
  crud?: boolean;
  status: RunStatus;
  startedAt: string;
  finishedAt: string | null;
  steps: string[];
  currentStep: number;
  /** Onde a saída da etapa atual começa no registro. */
  stepOffset: number;
};

export class RunRepository {
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  folderOf(id: string): string {
    return join(this.root, id);
  }

  save(run: RunRecord): void {
    mkdirSync(this.folderOf(run.id), { recursive: true });
    writeFileSync(join(this.folderOf(run.id), "run.json"), JSON.stringify(run, null, 2));
  }

  /** Do mais novo para o mais antigo. */
  list(): RunRecord[] {
    if (!existsSync(this.root)) return [];
    return readdirSync(this.root)
      .flatMap((id) => this.find(id) ?? [])
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  find(id: string): RunRecord | null {
    const text = this.readFile(id, "run.json");
    return text === null ? null : JSON.parse(text);
  }

  readFile(id: string, name: string): string | null {
    const file = join(this.folderOf(id), name);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  }

  hasCheckpoint(id: string): boolean {
    return CHECKPOINT_FILES.some((file) => existsSync(join(this.folderOf(id), file)));
  }

  /** O treino vê o arquivo ao fim do ajuste, salva e para. */
  requestPause(id: string): void {
    writeFileSync(join(this.folderOf(id), PAUSE_FILE), "");
  }

  clearPauseRequest(id: string): void {
    rmSync(join(this.folderOf(id), PAUSE_FILE), { force: true });
  }

  appendLog(id: string, text: string | Buffer): void {
    appendFileSync(this.logFile(id), text);
  }

  logSize(id: string): number {
    return this.withLog(id, 0, (file) => fstatSync(file).size);
  }

  /** O fim do registro, a partir de `from` e com no máximo `limit` bytes. */
  readLog(id: string, limit: number, from = 0): string {
    return this.withLog(id, "", (file) => {
      const size = fstatSync(file).size;
      const start = Math.max(from, size - limit);
      const buffer = Buffer.alloc(Math.max(0, size - start));
      readSync(file, buffer, 0, buffer.length, start);
      return buffer.toString("utf8");
    });
  }

  private logFile(id: string): string {
    return join(this.folderOf(id), "saida.log");
  }

  private withLog<Result>(id: string, empty: Result, read: (file: number) => Result): Result {
    if (!existsSync(this.logFile(id))) return empty;
    const file = openSync(this.logFile(id), "r");
    try {
      return read(file);
    } finally {
      closeSync(file);
    }
  }
}
