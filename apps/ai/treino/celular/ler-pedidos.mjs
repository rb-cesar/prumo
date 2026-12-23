// Traz do celular o histórico dos pedidos do chat, para o treino. Precisa do cabo USB e de uma APK de
// depuração. O destino fica fora do repositório: são frases reais de quem usa o app.
// Uso: node ler-pedidos.mjs D:/ia/prumo-treino/pedidos/pedidos.json
// O adb é o do PATH; outro caminho vai na variável ADB.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { saveChatHistory } from "./historico.mjs";
import { isInsideFolder, readChatRequests } from "./pedidos.mjs";

const [outputPath] = process.argv.slice(2);
const projectFolder = fileURLToPath(new URL("../../../../", import.meta.url));
if (!outputPath || isInsideFolder(outputPath, projectFolder)) {
  throw new Error("Diga um arquivo de saída fora da pasta do projeto.");
}

const pullFromPhone = () =>
  execFileSync(
    process.env.ADB ?? "adb",
    ["exec-out", "run-as", "app.prumo", "cat", "databases/prumoSQLite.db"],
    { maxBuffer: 256 * 1024 * 1024 },
  );

const requests = saveChatHistory({
  pullDatabase: pullFromPhone,
  readRequests: readChatRequests,
  outputPath,
});
const reviewed = requests.filter((request) => request.review !== null).length;
console.log(`${requests.length} pedidos (${reviewed} com plano concluído) em ${outputPath}`);
