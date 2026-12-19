import { ApplicationError } from "./application-error";

export type Outcome<Data, Reason extends string> =
  | { ok: true; data: Data }
  | { ok: false; reason: Reason };

/**
 * O tratador de erros do app, em um lugar só: o erro esperado vira um resultado com o motivo, para a
 * tela mostrar; o inesperado continua sendo lançado.
 */
export async function handleError<Data, Reason extends string = string>(
  work: () => Promise<Data>,
): Promise<Outcome<Data, Reason>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    if (error instanceof ApplicationError) return { ok: false, reason: error.reason as Reason };
    throw error;
  }
}
