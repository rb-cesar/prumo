import postgres from "postgres";

/** OIDs do Postgres. */
const BIGINT_TYPE = 20;
const DATE_TYPE = 1082;

export type Database = ReturnType<typeof connectDatabase>;
export type JsonValue = postgres.JSONValue;

export function connectDatabase(url: string) {
  return postgres(url, {
    // O pooler do Supabase não aceita prepared statements.
    prepare: false,
    onnotice: () => {},
    types: {
      // bigint vem como texto por padrão.
      cents: {
        to: BIGINT_TYPE,
        from: [BIGINT_TYPE],
        serialize: (value: number) => String(value),
        parse: (value: string) => Number(value),
      },
      // Sem isso, date vira Date e pode mudar de dia pelo fuso.
      day: {
        to: DATE_TYPE,
        from: [DATE_TYPE],
        serialize: (value: string) => value,
        parse: (value: string) => value,
      },
    },
  });
}
