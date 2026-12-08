import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fakeRepositories, renderMoneyHook } from "@/app/pages/money/money.test-helpers";
import { useOpeningBalanceSheet } from "./use-opening-balance-sheet";

async function submit(amountText: string) {
  const data = fakeRepositories();
  const onClose = vi.fn();
  const { result } = renderMoneyHook(() => useOpeningBalanceSheet({ onClose }), data);
  act(() => result.current.actions.changeAmount(amountText));
  await act(() => result.current.actions.submit());
  return { errorText: result.current.view.errorText, onClose, data };
}

describe("useOpeningBalanceSheet (BR-F05)", () => {
  it("aceita zero e fecha", async () => {
    const { data, onClose } = await submit("0");

    expect(await data.openingBalance.get()).toBe(0);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("recusa um saldo que não é número e continua aberta", async () => {
    const { errorText, onClose } = await submit("abc");

    expect(errorText).toBe("O valor não parece certo. Use um formato como 4.200,00.");
    expect(onClose).not.toHaveBeenCalled();
  });
});
