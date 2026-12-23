import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { ledgerEntry } from "@/tests/finances";
import { renderWithQuery } from "@/tests/render-with-query";
import { listedTask } from "@/tests/tasks";
import { MoneyPage } from "./money-page";

afterEach(cleanup);

const open = () =>
  renderWithQuery(
    <MemoryRouter>
      <MoneyPage />
    </MemoryRouter>,
  );

describe("Finanças", () => {
  it("mostra o que falta pagar e o que já foi pago, e filtra pelo envelope", async () => {
    const money = { amountInCents: 9990, direction: "expense", envelopeId: null } as const;
    fakeApi.hasTasks([listedTask({ title: "Pagar a internet", money })]);
    fakeApi.hasFinances({
      entries: [
        ledgerEntry(),
        ledgerEntry({ taskId: "task-8", title: "Aluguel", envelopeId: "housing" }),
      ],
    });
    open();

    expect(await screen.findByText("Pagar a internet")).not.toBeNull();
    expect(screen.getByText("Aluguel")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Mercado/ }));

    expect(screen.getByText("Mercado do bairro")).not.toBeNull();
    expect(screen.queryByText("Aluguel")).toBeNull();
  });

  it("pede o saldo inicial enquanto falta, e grava em centavos", async () => {
    fakeApi.hasFinances({ needsOpeningBalance: true });
    fakeApi.answer("PUT /opening-balance", 204);
    open();

    fireEvent.click(await screen.findByRole("button", { name: /saldo/i }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "4.200,00" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar/ }));

    await waitFor(() =>
      expect(fakeApi.requestsTo("PUT /opening-balance")[0]?.body).toEqual({
        amountInCents: 420000,
      }),
    );
  });
});
