// Copia o banco do app para uma pasta temporária, lê o histórico e apaga a cópia.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** `pullDatabase` devolve os bytes do banco; `readRequests` lê os pedidos de um arquivo de banco. */
export function saveChatHistory({ pullDatabase, readRequests, outputPath }) {
  // A cópia leva o banco inteiro, com os dados do app: ela é apagada assim que o histórico é lido.
  const folder = mkdtempSync(join(tmpdir(), "prumo-banco-"));
  try {
    const databasePath = join(folder, "copia.db");
    writeFileSync(databasePath, pullDatabase());
    const requests = readRequests(databasePath);
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, `${JSON.stringify(requests, null, 2)}\n`);
    return requests;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
