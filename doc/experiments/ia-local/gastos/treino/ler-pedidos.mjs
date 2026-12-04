// Traz do celular o histórico dos pedidos do chat, para o treino. Precisa do cabo USB e de uma APK de
// depuração. O destino fica fora do repositório: são frases reais de quem usa o app.
// Uso: node ler-pedidos.mjs D:/ia/prumo-treino/pedidos/pedidos.json
// O adb é o do PATH; outro caminho vai na variável ADB.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isInsideFolder, readChatRequests } from "./pedidos.mjs";

const [outputPath] = process.argv.slice(2);
const projectFolder = fileURLToPath(new URL("../../../../../", import.meta.url));
if (!outputPath || isInsideFolder(outputPath, projectFolder)) {
  throw new Error("Diga um arquivo de saída fora da pasta do projeto.");
}

// A cópia leva o banco inteiro, com os dados do app: ela é apagada assim que o histórico é lido.
const folder = mkdtempSync(join(tmpdir(), "prumo-banco-"));
try {
  const databasePath = join(folder, "copia.db");
  const database = execFileSync(
    process.env.ADB ?? "adb",
    ["exec-out", "run-as", "app.prumo", "cat", "databases/prumoSQLite.db"],
    { maxBuffer: 256 * 1024 * 1024 },
  );
  writeFileSync(databasePath, database);
  const requests = readChatRequests(databasePath);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(requests, null, 2)}\n`);
  const reviewed = requests.filter((request) => request.review !== null).length;
  console.log(`${requests.length} pedidos (${reviewed} com plano concluído) em ${outputPath}`);
} finally {
  rmSync(folder, { recursive: true, force: true });
}
