/*
 * O que está aberto por cima da tela. O voltar do Android fecha o último que abriu.
 */

import { useEffect, useRef } from "react";

const open: Array<() => void> = [];

/** Enquanto `isOpen`, o voltar chama `close` em vez de mudar de tela. */
export function useCloseOnBack(close: () => void, isOpen = true): void {
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!isOpen) return;
    const closeThis = () => closeRef.current();
    open.push(closeThis);
    return () => {
      open.splice(open.indexOf(closeThis), 1);
    };
  }, [isOpen]);
}

/** `false` se não havia nada aberto. */
export function closeTopmost(): boolean {
  const close = open.at(-1);
  close?.();
  return close !== undefined;
}
