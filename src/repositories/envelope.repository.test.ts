import { describe, expect, it } from "vitest";
import { TestDatabase } from "../infra/database/test-database";
import { SqliteEnvelopeRepository } from "./envelope.repository";

describe("EnvelopeRepository (SQLite em memória)", () => {
  it("já traz os envelopes do app, na ordem, com Moradia fixo", async () => {
    const repository = new SqliteEnvelopeRepository(await TestDatabase.create());

    const envelopes = await repository.list();

    expect(envelopes.map((envelope) => envelope.name)).toEqual([
      "Moradia",
      "Mercado",
      "Transporte",
      "Lazer",
      "Saúde",
      "Assinaturas",
      "Restaurantes",
    ]);
    expect(envelopes.filter((envelope) => envelope.isFixed).map((envelope) => envelope.id)).toEqual(
      ["housing"],
    );
  });
});
