import { describe, expect, it } from "vitest";
import { InMemoryAccessKeyRepository } from "../repositories/access-key.repository.ts";
import { FixedClock } from "../tests/fixed-clock.ts";
import { AccessKeyService } from "./access-key.service.ts";

function setUp() {
  const repository = new InMemoryAccessKeyRepository();
  const clock = new FixedClock();
  return { repository, clock, service: new AccessKeyService(repository, clock) };
}

describe("AccessKeyService", () => {
  it("cria uma chave longa que passa a valer", async () => {
    const { service } = setUp();
    const key = await service.create("Meu celular");
    expect(key).toMatch(/^prumo_[\w-]{43}$/);
    expect(await service.isValid(key)).toBe(true);
    expect(await service.isValid(`${key}x`)).toBe(false);
  });

  it("guarda o hash, nunca a chave", async () => {
    const { service, repository } = setUp();
    const key = await service.create("  Meu celular  ");
    const saved = await repository.findActiveByDevice("Meu celular");
    expect(saved?.keyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(saved)).not.toContain(key);
  });

  it("cada aparelho tem a sua", async () => {
    const { service } = setUp();
    const phoneKey = await service.create("Celular");
    const tabletKey = await service.create("Tablet");
    expect(phoneKey).not.toBe(tabletKey);
    await service.revoke("Celular");
    expect(await service.isValid(phoneKey)).toBe(false);
    expect(await service.isValid(tabletKey)).toBe(true);
  });

  it("recusa aparelho sem nome ou que já tem chave", async () => {
    const { service } = setUp();
    await expect(service.create("   ")).rejects.toMatchObject({ reason: "device-name-required" });
    await service.create("Celular");
    await expect(service.create("Celular")).rejects.toMatchObject({
      reason: "device-already-has-key",
    });
  });

  it("depois de cancelar, o aparelho pode ganhar outra", async () => {
    const { service } = setUp();
    const lostKey = await service.create("Celular");
    await service.revoke("Celular");
    const newKey = await service.create("Celular");
    expect(await service.isValid(lostKey)).toBe(false);
    expect(await service.isValid(newKey)).toBe(true);
  });

  it("recusa cancelar o que não existe", async () => {
    const { service } = setUp();
    await expect(service.revoke("Celular")).rejects.toMatchObject({
      reason: "access-key-not-found",
    });
  });
});
