import type { Profile } from "@prumo/shared/schemas/profile.schema";
import type { Database } from "../infra/database/database.ts";

export type ProfileRepository = {
  find(): Promise<Profile>;
  save(profile: Profile): Promise<void>;
};

/** Mora na linha única de `account_settings`. */
export class PostgresProfileRepository implements ProfileRepository {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  async find(): Promise<Profile> {
    const [row] = await this.database<{ person_name: string }[]>`
      SELECT person_name FROM account_settings WHERE id = 1
    `;
    return { name: row?.person_name ?? "" };
  }

  async save({ name }: Profile): Promise<void> {
    await this.database`
      INSERT INTO account_settings (id, person_name)
      VALUES (1, ${name})
      ON CONFLICT (id) DO UPDATE SET person_name = excluded.person_name, updated_at = now()
    `;
  }
}

export class InMemoryProfileRepository implements ProfileRepository {
  private profile: Profile = { name: "" };

  async find(): Promise<Profile> {
    return this.profile;
  }

  async save(profile: Profile): Promise<void> {
    this.profile = profile;
  }
}
