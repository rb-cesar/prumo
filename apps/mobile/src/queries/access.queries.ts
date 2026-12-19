/*
 * A entrada no app com a chave de acesso (ADR 0011).
 */

import { type AccessRefusal, accessKeySchema } from "@prumo/shared/schemas/access.schema";
import { checkAccessKey } from "../infra/api-client";
import { parseWith } from "../schemas/_schema.base";
import { useAccessStore } from "../stores/access.store";
import { useWriteQueries } from "./_queries.base";

export function useAccessQueries() {
  const { write, isWriting } = useWriteQueries();
  const enterWith = useAccessStore((state) => state.enter);

  return {
    isWriting,
    /** Confere a chave colada com a API e, se ela vale, passa a usá-la. */
    enter: (typedKey: string) =>
      write<AccessRefusal>(async () => {
        const accessKey = parseWith(accessKeySchema, typedKey);
        await checkAccessKey(accessKey);
        await enterWith(accessKey);
      }),
  };
}
