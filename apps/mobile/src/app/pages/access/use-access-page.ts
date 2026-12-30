import { useState } from "react";
import { useAccessQueries } from "@/queries/access.queries";
import { leaveApp, useAndroidBackListener } from "@/queries/android-back.queries";
import { useAccessStore } from "@/stores/access.store";

const REJECTED_TEXT = "A chave deste aparelho não vale mais. Cole outra.";
const FAILURE_TEXTS = {
  "invalid-access-key": "Essa chave não vale. Confira se ela foi copiada inteira.",
  "api-unavailable": "Não foi possível falar com o servidor. Confira a internet e tente de novo.",
} as const;

export function useAccessPage() {
  const access = useAccessQueries();
  const wasRejected = useAccessStore((state) => state.wasRejected);
  const [keyText, setKeyText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(wasRejected ? REJECTED_TEXT : null);

  // Sem a chave não há outra tela: o voltar do Android sai do app.
  useAndroidBackListener(leaveApp);

  return {
    state: { isChecking: access.isWriting },
    view: { keyText, errorText },
    actions: {
      changeKey: setKeyText,
      /** Se a chave vale, o app troca de tela sozinho. */
      async enter(): Promise<void> {
        const outcome = await access.enter(keyText);
        setErrorText(outcome.ok ? null : FAILURE_TEXTS[outcome.reason]);
      },
    },
  };
}
