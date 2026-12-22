import { useCallback, useEffect, useState } from "react";

const NOTICE_MILLISECONDS = 3200;

/** Um recado curto por cima da tela, que some sozinho. */
export function useNotice() {
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [notice]);
  return {
    text: notice?.text ?? null,
    say: useCallback((text: string) => setNotice({ text }), []),
  };
}
