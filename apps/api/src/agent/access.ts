/* Quem pode falar com a Yuna: a mesma chave de acesso das rotas, no cabeçalho. */

const BEARER_FORMAT = /^Bearer (\S+)$/;

export async function hasAccess(
  request: Request,
  isValid: (key: string) => Promise<boolean>,
): Promise<boolean> {
  const key = BEARER_FORMAT.exec(request.headers.get("Authorization") ?? "")?.[1];
  return key !== undefined && (await isValid(key));
}
