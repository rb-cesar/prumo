import { createHash, randomBytes } from "node:crypto";
import { generateId } from "@prumo/shared/helpers/ids";
import { NotFoundError, ValidationError } from "../helpers/application-error.ts";
import type { Clock } from "../infra/clock.ts";
import type { AccessKeyRepository } from "../repositories/access-key.repository.ts";

const KEY_PREFIX = "prumo_";
const KEY_BYTES = 32;

export type AccessKeyRefusal =
  | "device-name-required"
  | "device-already-has-key"
  | "access-key-not-found";

export class AccessKeyService {
  private readonly accessKeyRepository: AccessKeyRepository;
  private readonly clock: Clock;

  constructor(accessKeyRepository: AccessKeyRepository, clock: Clock) {
    this.accessKeyRepository = accessKeyRepository;
    this.clock = clock;
  }

  /** A chave só aparece aqui. No banco fica o hash. */
  async create(deviceName: string): Promise<string> {
    const name = deviceName.trim();
    if (name === "") throw new ValidationError<AccessKeyRefusal>("device-name-required");
    if ((await this.accessKeyRepository.findActiveByDevice(name)) !== null) {
      throw new ValidationError<AccessKeyRefusal>("device-already-has-key");
    }

    const key = KEY_PREFIX + randomBytes(KEY_BYTES).toString("base64url");
    await this.accessKeyRepository.save({
      id: generateId(),
      keyHash: this.hashOf(key),
      deviceName: name,
      createdAt: this.clock.now(),
      revokedAt: null,
    });
    return key;
  }

  /** Cancela a chave de um aparelho: ele deixa de entrar na hora. */
  async revoke(deviceName: string): Promise<void> {
    const accessKey = await this.accessKeyRepository.findActiveByDevice(deviceName.trim());
    if (accessKey === null) throw new NotFoundError<AccessKeyRefusal>("access-key-not-found");
    await this.accessKeyRepository.save({ ...accessKey, revokedAt: this.clock.now() });
  }

  async isValid(key: string): Promise<boolean> {
    return (await this.accessKeyRepository.findActiveByHash(this.hashOf(key))) !== null;
  }

  /** A chave é longa e aleatória, sha-256 basta. */
  private hashOf(key: string): string {
    return createHash("sha256").update(key).digest("hex");
  }
}
