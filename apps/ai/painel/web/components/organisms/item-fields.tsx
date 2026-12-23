import type { Item } from "../../../shared/phrases.ts";
import { ACTION_LABELS, ENVELOPES, withAction } from "../../phrase-texts.ts";
import { Field } from "../molecules/field.tsx";

type ItemFieldsProps = { item: Item; today: string; onChange: (item: Item) => void };

const DAY_MS = 86_400_000;
const dateOf = (today: string, days: number) =>
  new Date(Date.parse(today) + days * DAY_MS).toISOString().slice(0, 10);
const daysOf = (today: string, date: string) =>
  Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS);

/** O gabarito de um item: o que o modelo deveria responder. */
export function ItemFields({ item, today, onChange }: ItemFieldsProps) {
  const set = (change: Partial<Item>) => onChange({ ...item, ...change });
  const isTask = item.action === "createTask";
  return (
    <div className="fields">
      <Field label="O que é">
        <select
          value={item.action}
          onChange={(e) => onChange(withAction(item, e.target.value as Item["action"]))}
        >
          {Object.entries(ACTION_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      {item.action === "unsupported" ? null : (
        <>
          <Field label="Nome">
            <input
              value={item.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Field>
          <Field label="Valor (R$)">
            <input
              type="number"
              min="0"
              step="0.01"
              value={item.amount ?? ""}
              onChange={(e) => {
                const amount = Number(e.target.value) > 0 ? Number(e.target.value) : null;
                const direction = amount && isTask ? (item.direction ?? "expense") : null;
                set({ amount, direction });
              }}
            />
          </Field>
        </>
      )}
      {item.action === "createExpense" ? (
        <Field label="Envelope">
          <select
            value={item.envelopeName ?? ""}
            onChange={(e) => set({ envelopeName: e.target.value || null })}
          >
            <option value="">Nenhum</option>
            {ENVELOPES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </Field>
      ) : null}
      {isTask ? (
        <>
          <Field label="Quando">
            <input
              type="date"
              value={item.days === null ? "" : dateOf(today, item.days)}
              onChange={(e) => set({ days: e.target.value ? daysOf(today, e.target.value) : null })}
            />
          </Field>
          <Field label="Hora">
            <input
              type="time"
              value={item.time ?? ""}
              onChange={(e) => set({ time: e.target.value || null })}
            />
          </Field>
          {item.amount === null ? null : (
            <Field label="Dinheiro">
              <select
                value={item.direction ?? "expense"}
                onChange={(e) => set({ direction: e.target.value as "expense" | "income" })}
              >
                <option value="expense">A pagar</option>
                <option value="income">A receber</option>
              </select>
            </Field>
          )}
          <Field label="Já foi feita?">
            <select
              value={item.done ? "sim" : "nao"}
              onChange={(e) => set({ done: e.target.value === "sim" })}
            >
              <option value="nao">Não</option>
              <option value="sim">Sim</option>
            </select>
          </Field>
        </>
      ) : null}
    </div>
  );
}
