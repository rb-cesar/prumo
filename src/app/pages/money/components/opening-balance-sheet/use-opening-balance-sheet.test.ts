import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { savedOpeningBalance } from "@/tests/records";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { useOpeningBalanceSheet } from "./use-opening-balance-sheet";

async function submit(amountText: string) {
  const onClose = vi.fn();
  const { result } = renderHookWithQuery(() => useOpeningBalanceSheet({ onClose }));
  act(() => result.current.actions.changeAmount(amountText));
  await act(() => result.current.actions.submit());
  return { errorText: result.current.view.errorText, onClose };
}

describe("useOpeningBalanceSheet (BR-F05)", () => {
  it("aceita zero e fecha", async () => {
    const { onClose } = await submit("0");

    expect(await savedOpeningBalance()).toBe(0);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("recusa um saldo que não é número e continua aberta", async () => {
    const { errorText, onClose } = await submit("abc");

    expect(errorText).toBe("O valor não parece certo. Use um formato como 4.200,00.");
    expect(onClose).not.toHaveBeenCalled();
  });
});
