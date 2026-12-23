/** Lê o histórico dos pedidos do chat em uma cópia do banco do app (ver ler-pedidos.mjs). */
import { isAbsolute, relative, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";

const openedJson = (text) => (text === null ? null : JSON.parse(text));

function requestFromRow(row) {
  return {
    id: row.id,
    phrase: row.phrase,
    sentOn: row.sent_on,
    engine: row.engine,
    envelopeNames: openedJson(row.envelope_names),
    reply: openedJson(row.reply),
    failure: row.failure,
    review:
      row.outcome === null ? null : { outcome: row.outcome, cards: openedJson(row.reviewed_cards) },
  };
}

export function readChatRequests(databasePath) {
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const table = database
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'chat_requests'")
      .get();
    if (table === undefined) {
      throw new Error("O app deste celular ainda não guarda o histórico: instale a versão nova.");
    }
    return database
      .prepare("SELECT * FROM chat_requests WHERE deleted_at IS NULL ORDER BY rowid")
      .all()
      .map(requestFromRow);
  } finally {
    database.close();
  }
}

export function isInsideFolder(path, folder) {
  const fromFolder = relative(resolve(folder), resolve(path));
  return fromFolder !== ".." && !fromFolder.startsWith(`..${sep}`) && !isAbsolute(fromFolder);
}
