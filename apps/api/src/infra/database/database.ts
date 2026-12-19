import postgres from "postgres";

/** Os números com que o Postgres identifica os tipos que o driver não lê do jeito que a API usa. */
const BIGINT_TYPE = 20;
const DATE_TYPE = 1082;

/** A conexão com o Postgres. O SQL é escrito nos repositories. */
export type Database = ReturnType<typeof connectDatabase>;

export function connectDatabase(url: string) {
  return postgres(url, {
    // O Supabase, pelo endereço que divide conexões, não aceita consultas preparadas.
    prepare: false,
    onnotice: () => {},
    types: {
      // Os centavos. O padrão do driver é texto; o mapper recusa o que não couber num número exato.
      cents: {
        to: BIGINT_TYPE,
        from: [BIGINT_TYPE],
        serialize: (value: number) => String(value),
        parse: (value: string) => Number(value),
      },
      // Um dia é `AAAA-MM-DD`. O padrão do driver é um `Date`, que muda de dia conforme o fuso.
      day: {
        to: DATE_TYPE,
        from: [DATE_TYPE],
        serialize: (value: string) => value,
        parse: (value: string) => value,
      },
    },
  });
}
