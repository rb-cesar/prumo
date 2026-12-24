import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { TaskActionSettings } from "trama-engine/editor";
import { Segmented } from "@/app/components/molecules/segmented";
import { localToday } from "@/helpers/local-today";
import { PluginForm } from "../plugin-form";

const DIRECTIONS: Array<{ value: TaskActionSettings["direction"]; label: string }> = [
  { value: "expense", label: "Despesa" },
  { value: "income", label: "Receita" },
];

const moneyText = (value: string | number) =>
  Money.ofCents(Math.round(Number(value) * 100)).format();

const dayText = (value: string | number) => describeDay(String(value), localToday()).toLowerCase();

type CreateTaskFieldsProps = {
  settings: TaskActionSettings;
  milestones: readonly Milestone[];
  onChange: (settings: Partial<TaskActionSettings>) => void;
};

/** Criar: o título à vista; prazo, valor e milestone em "Mais opções". */
export function CreateTaskFields({ settings, milestones, onChange }: CreateTaskFieldsProps) {
  const { title, dueDate, amount, direction, milestoneId } = settings;
  const milestone = milestones.find((other) => other.id === milestoneId);
  return (
    <>
      <PluginForm.Text
        label="Título"
        value={title}
        isRequired
        onChange={(next) => onChange({ title: next })}
      />
      <PluginForm.More isFilled={dueDate !== null || amount !== null || milestoneId !== null}>
        <PluginForm.Value
          label="Prazo"
          kind="date"
          value={dueDate}
          onChange={(next) => onChange({ dueDate: next })}
        />
        <PluginForm.Value
          label="Valor, em reais"
          kind="number"
          value={amount}
          onChange={(next) => onChange({ amount: next })}
        />
        {amount === null ? null : (
          <Segmented
            kind="choice"
            label="Tipo"
            value={direction}
            onChange={(next) => onChange({ direction: next })}
            options={DIRECTIONS}
          />
        )}
        <PluginForm.Select
          label="Milestone"
          value={milestoneId}
          emptyText="Nenhum"
          options={milestones.map(({ id, title: name }) => [id, name] as const)}
          onChange={(next) => onChange({ milestoneId: next })}
        />
      </PluginForm.More>
      <PluginForm.Preview>
        Criar a tarefa <PluginForm.PreviewText value={title} />
        {dueDate === null ? (
          ", sem prazo"
        ) : (
          <>
            , com prazo <PluginForm.PreviewValue value={dueDate} format={dayText} />
          </>
        )}
        {amount === null ? (
          " e sem valor"
        ) : (
          <>
            , {direction === "expense" ? "despesa" : "receita"} de{" "}
            <PluginForm.PreviewValue value={amount} format={moneyText} />
          </>
        )}
        {milestone === undefined ? "." : `, no milestone ${milestone.title}.`}
      </PluginForm.Preview>
    </>
  );
}
