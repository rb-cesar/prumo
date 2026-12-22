import { EmptyCard } from "@/app/components/molecules/empty-card";
import { ListRow } from "@/app/components/molecules/list-row";
import { Section } from "@/app/components/molecules/section";
import { TaskFormSheet } from "@/app/components/organisms/task-form-sheet";
import { Screen } from "@/app/components/templates/screen";
import { EnvelopeRow } from "@/app/pages/money/components/envelope-row";
import { MoneyRow } from "@/app/pages/money/components/money-row";
import { OpeningBalanceSheet } from "@/app/pages/money/components/opening-balance-sheet";
import { useMoneyPage } from "./use-money-page";

/** As finanças são uma visão das tarefas que têm valor: abertas, a pagar; fechadas, pagas. */
export function MoneyPage() {
  const { state, view, controls } = useMoneyPage();

  return (
    <Screen>
      <Screen.Header title="Finanças" subtitle={view?.monthText ?? null}>
        <Screen.IconButton icon="plus" label="Novo gasto" onClick={controls.openExpenseForm} />
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} />
        {view === null ? null : (
          <>
            <div className="hero">
              <span className="hero-label">Pode gastar hoje</span>
              <span className="hero-amount">{view.hero.allowanceText}</span>
              <span className="hero-detail">{view.hero.detailText}</span>
            </div>

            <div>
              <dl className="stats">
                {view.summary.map((stat) => (
                  <div key={stat.label} className="stat">
                    <dt className="stat-label">{stat.label}</dt>
                    <dd className="stat-value">{stat.text}</dd>
                  </div>
                ))}
              </dl>
              {view.needsOpeningBalance ? (
                <button className="link mt-2" type="button" onClick={controls.openOpeningBalance}>
                  Informar o saldo inicial
                </button>
              ) : null}
            </div>

            <Section>
              <Section.Title title="Vem das tarefas" />
              {view.pendingRows.length === 0 ? (
                <EmptyCard
                  title="Nada a pagar ou a receber"
                  hint="As tarefas abertas com valor aparecem aqui."
                />
              ) : (
                <div className="card flush list">
                  {view.pendingRows.map((row) => (
                    <MoneyRow key={row.taskId} row={row} icon="flag" />
                  ))}
                </div>
              )}
            </Section>

            <Section>
              <Section.Title title="Envelopes" />
              <div className="card flush list">
                {view.envelopes.map((row) => (
                  <EnvelopeRow
                    key={row.id}
                    row={row}
                    isSelected={row.id === state.envelopeFilterId}
                    onToggle={controls.toggleEnvelopeFilter}
                  />
                ))}
                {view.withoutEnvelopeText === null ? null : (
                  <ListRow>
                    <ListRow.Text title="Sem envelope" />
                    <span className="small numeric muted">{view.withoutEnvelopeText}</span>
                  </ListRow>
                )}
              </div>
            </Section>

            <Section>
              <Section.Title
                title={view.filterName === null ? "Pago e recebido" : `Pago em ${view.filterName}`}
              />
              {view.dayGroups.length === 0 ? (
                <EmptyCard
                  title="Nada pago ou recebido"
                  hint="Feche uma tarefa com valor e ela aparece aqui."
                />
              ) : (
                <div className="card flush">
                  {view.dayGroups.map((group) => (
                    <div key={group.dayText}>
                      <h3 className="day-heading">{group.dayText}</h3>
                      <div className="list">
                        {group.rows.map((row) => (
                          <MoneyRow key={row.taskId} row={row} icon="check" />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          </>
        )}
      </Screen.Body>

      {state.openSheet === "expense" ? (
        <TaskFormSheet
          startingWith={{ moneyKind: "expense", isClosed: true }}
          onClose={controls.closeSheet}
        />
      ) : null}
      {state.openSheet === "opening-balance" ? (
        <OpeningBalanceSheet onClose={controls.closeSheet} />
      ) : null}
    </Screen>
  );
}
