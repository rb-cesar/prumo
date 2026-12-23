import { useCallback, useEffect, useState } from "react";
import type { DataDto } from "../../shared/phrases.ts";
import type { PanelApi } from "../infra/panel-api.ts";

const REFRESH_MS = 2_000;

/** As frases e as variantes. Só fica relendo enquanto a IA reescreve. */
export function useData(api: PanelApi) {
  const [data, setData] = useState<DataDto | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await api.readData());
    } catch {
      setMessage("Sem resposta do painel.");
    }
  }, [api]);

  const rewriting = data?.rewrite.running ?? false;
  useEffect(() => {
    void refresh();
    if (!rewriting) return;
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh, rewriting]);

  /** Faz e relê. O que a ação devolver em texto vira o aviso da tela. */
  const act = async (action: () => Promise<unknown>) => {
    setMessage(null);
    try {
      const result = await action();
      if (typeof result === "string") setMessage(result);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não deu certo.");
    }
    await refresh();
  };

  return { data, message, act };
}
