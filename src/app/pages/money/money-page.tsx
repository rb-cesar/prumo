import { CompleteTaskSheet } from "@/app/components/complete-task-sheet";
import { Icon } from "@/app/components/icon";
import { AddTransactionSheet } from "@/app/pages/money/components/add-transaction-sheet";
import { EnvelopeRow } from "@/app/pages/money/components/envelope-row";
import { OpeningBalanceSheet } from "@/app/pages/money/components/opening-balance-sheet";
import { PayableRow } from "@/app/pages/money/components/payable-row";
import { TransactionDetailSheet } from "@/app/pages/money/components/transaction-detail-sheet";
import { TransactionRow } from "@/app/pages/money/components/transaction-row";
import { useMoneyPage } from "./use-money-page";

export function MoneyPage() {
  const { state, view, completion, controls, actions } = useMoneyPage();
  const { openSheet } = state;

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col">
      <header className="app-header">
        <div>
          <div className="app-eyebrow">
            <span>Envelopes</span>
          </div>
          <h1 className="app-title">Finanças</h1>
          <p className="app-subtitle">{view?.monthText ?? " "}</p>
        </div>
      </header>

      <main className="flex flex-col gap-section px-4 pb-40 pt-1.5">
        {state.status === "loading" ? <p className="text-small text-ink-2">Carregando…</p> : null}

        {state.status === "error" ? (
          <div className="card">
            <div className="empty">
              <strong>Não foi possível carregar as finanças</strong>
              Feche e abra o app de novo.
            </div>
          </div>
        ) : null}

        {view === null ? null : (
          <>
            <section className="stats" aria-label="Resumo do mês">
              <div className="stat">
                <span className="stat-label">Entrou</span>
                <span className="stat-value text-pos-ink">{view.summary.incomeText}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Saiu</span>
                <span className="stat-value">{view.summary.expenseText}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Guardado</span>
                <span className="stat-value text-steel-ink">{view.summary.savedText}</span>
              </div>
            </section>
            <p className="small muted">
              Saldo em conta hoje:{" "}
              <strong className="numeric text-ink">{view.summary.accountBalanceText}</strong>{" "}
              <button className="link" type="button" onClick={controls.openOpeningBalance}>
                {view.needsOpeningBalance ? "informar saldo inicial" : "ajustar saldo inicial"}
              </button>
            </p>

            <section>
              <h2 className="section-title">
                <span>Envelopes de {view.monthName}</span>
              </h2>
              <div className="card flush list">
                {view.envelopes.map((row) => (
                  <EnvelopeRow
                    key={row.id}
                    row={row}
                    isSelected={view.envelopeFilter?.id === row.id}
                    onToggle={controls.toggleEnvelopeFilter}
                  />
                ))}
              </div>
            </section>

            <section>
              <h2 className="section-title">
                <span>
                  A pagar e a receber <span className="count">{view.payables.length}</span>
                </span>
              </h2>
              {view.payables.length === 0 ? (
                <div className="card">
                  <div className="empty">
                    <strong>Nada a pagar ou receber</strong>
                    Tarefas com valor aparecem aqui.
                  </div>
                </div>
              ) : (
                <div className="card flush list">
                  {view.payables.map((row) => (
                    <PayableRow key={row.id} row={row} onComplete={actions.completePayable} />
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="section-title">
                <span>Lançamentos</span>
                {view.envelopeFilter === null ? null : (
                  <button
                    className="link"
                    type="button"
                    onClick={() =>
                      view.envelopeFilter && controls.toggleEnvelopeFilter(view.envelopeFilter.id)
                    }
                  >
                    Mostrando {view.envelopeFilter.name} · limpar
                  </button>
                )}
              </h2>
              <div className="card flush">
                {view.dayGroups.length === 0 ? (
                  <div className="empty">
                    <strong>Nenhum lançamento</strong>
                    Use o botão + para registrar um gasto.
                  </div>
                ) : (
                  view.dayGroups.map((group) => (
                    <div key={group.dayText}>
                      <div className="day-heading">{group.dayText}</div>
                      {group.rows.map((row) => (
                        <TransactionRow key={row.id} row={row} onOpen={controls.openDetail} />
                      ))}
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )}
      </main>

      {view === null ? null : (
        <button
          className="fab fixed bottom-above-tabs right-4 z-10"
          type="button"
          aria-label="Adicionar"
          onClick={controls.openAddSheet}
        >
          <Icon name="plus" size={26} />
        </button>
      )}

      {openSheet?.kind === "add" && view !== null ? (
        <AddTransactionSheet envelopeOptions={view.envelopeOptions} onClose={controls.closeSheet} />
      ) : null}

      {view === null || view.detailRow === null ? null : (
        <TransactionDetailSheet
          row={view.detailRow}
          onRemove={() => view.detailRow && actions.removeTransaction(view.detailRow.id)}
          onClose={controls.closeSheet}
        />
      )}

      {completion === null ? null : (
        <CompleteTaskSheet
          pending={completion.pending}
          today={completion.today}
          onChoose={completion.choose}
          onCancel={completion.cancel}
        />
      )}

      {openSheet?.kind === "opening-balance" ? (
        <OpeningBalanceSheet onClose={controls.closeSheet} />
      ) : null}
    </div>
  );
}
