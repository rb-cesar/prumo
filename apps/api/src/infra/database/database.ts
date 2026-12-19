import postgres from "postgres";

/** A conexão com o Postgres. O SQL é escrito nos repositories. */
export type Database = postgres.Sql;

export function connectDatabase(url: string): Database {
  return postgres(url, {
    // O Supabase, pelo endereço que divide conexões, não aceita consultas preparadas.
    prepare: false,
    onnotice: () => {},
  });
}
