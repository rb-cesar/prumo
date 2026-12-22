/** Passado por parâmetro para o teste escolher o id. */
export type IdGenerator = () => string;

/** Ids gerados no aparelho: dois aparelhos criando registros offline nunca repetem o número. */
export const generateId: IdGenerator = () => crypto.randomUUID();
