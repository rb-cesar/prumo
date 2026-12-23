import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { isInsideFolder, readChatRequests } from "./pedidos.mjs";

const folder = mkdtempSync(join(tmpdir(), "prumo-pedidos-"));
after(() => rmSync(folder, { recursive: true, force: true }));

// A tabela como o app antigo a criava no celular.
const PHONE_TABLE = `CREATE TABLE chat_requests (
  id TEXT PRIMARY KEY,
  phrase TEXT NOT NULL,
  sent_on TEXT NOT NULL,
  engine TEXT NOT NULL CHECK (engine IN ('rules', 'trained-model')),
  envelope_names TEXT NOT NULL,
  reply TEXT,
  failure TEXT,
  outcome TEXT CHECK (outcome IN ('confirmed', 'cancelled')),
  reviewed_cards TEXT,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
)`;

/** Um banco com a tabela que o app cria, com os pedidos dados. */
function databaseWith(name, rows) {
  const path = join(folder, name);
  const database = new DatabaseSync(path);
  if (rows !== null) {
    database.exec(PHONE_TABLE);
    const insert = database.prepare(
      `INSERT INTO chat_requests (id, phrase, sent_on, engine, envelope_names, reply, failure,
                                  outcome, reviewed_cards, updated_at, deleted_at)
       VALUES (?, ?, '2026-11-30', 'trained-model', '["Mercado"]', ?, NULL, ?, ?, 'agora', ?)`,
    );
    for (const row of rows) insert.run(...row);
  }
  database.close();
  return path;
}

test("lê os pedidos na ordem, com os textos guardados já abertos, e ignora os apagados", () => {
  const path = databaseWith("com-pedidos.db", [
    ["1", "paguei 45", '{"items":[]}', "confirmed", '[{"wasMarked":true}]', null],
    ["2", "na verdade foi 54", null, null, null, null],
    ["3", "apagado", null, null, null, "2026-11-30"],
  ]);

  assert.deepEqual(readChatRequests(path), [
    {
      id: "1",
      phrase: "paguei 45",
      sentOn: "2026-11-30",
      engine: "trained-model",
      envelopeNames: ["Mercado"],
      reply: { items: [] },
      failure: null,
      review: { outcome: "confirmed", cards: [{ wasMarked: true }] },
    },
    {
      id: "2",
      phrase: "na verdade foi 54",
      sentOn: "2026-11-30",
      engine: "trained-model",
      envelopeNames: ["Mercado"],
      reply: null,
      failure: null,
      review: null,
    },
  ]);
});

test("avisa quando o app do celular ainda não guarda o histórico", () => {
  const path = databaseWith("antigo.db", null);

  assert.throws(() => readChatRequests(path), /ainda não guarda o histórico/);
});

test("reconhece um destino dentro do projeto, para as frases não irem para o repositório", () => {
  assert.equal(isInsideFolder("D:/Dev/prumo/doc/pedidos.json", "D:/Dev/prumo"), true);
  assert.equal(isInsideFolder("D:/Dev/prumo/../prumo/pedidos.json", "D:/Dev/prumo"), true);
  assert.equal(isInsideFolder("D:/ia/prumo-treino/pedidos.json", "D:/Dev/prumo"), false);
  assert.equal(isInsideFolder("D:/Dev/prumo-outro/pedidos.json", "D:/Dev/prumo"), false);
});
