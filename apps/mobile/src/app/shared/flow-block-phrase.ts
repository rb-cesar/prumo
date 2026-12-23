/*
 * A frase de cada bloco, com as palavras que a pessoa toca para mudar. Cada escolha já traz o bloco como
 * ele fica: quem desenha só entrega o escolhido de volta.
 */

import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type {
  FlowNode,
  FlowNodeOf,
  FlowNodeType,
  FlowSettingsOf,
  InspectedBlock,
  TaskTriggerEvent,
} from "trama-engine/editor";
import { localToday } from "@/helpers/local-today";

type Option<Choice> = { label: string; isSelected: boolean; choice: Choice };

/** O valor que se escreve, quando as opções não bastam. */
type Field<Choice> = {
  kind: "text" | "time" | "money";
  label: string;
  value: string;
  /** `null` se o que foi escrito não serve. */
  choiceOf: (value: string) => Choice | null;
};

type Part<Choice> =
  | { kind: "text"; text: string; isMissing: boolean }
  | {
      kind: "word";
      key: string;
      text: string;
      /** Falta escolher ou escrever. */
      isMissing: boolean;
      options: Array<Option<Choice>>;
      field: Field<Choice> | null;
    };

export type PhrasePart = Part<FlowNode>;
export type PhraseWord = Extract<PhrasePart, { kind: "word" }>;

const text = (value: string, isMissing = false) =>
  ({ kind: "text", text: value, isMissing }) as const;

type WordInput<Choice> = {
  key: string;
  options: Array<Option<Choice>>;
  field?: Field<Choice> | null;
  /** O texto da palavra; sem ele, é o da opção escolhida. */
  text?: string | undefined;
};

/** Sem opção escolhida nem texto, a palavra pede uma escolha. */
function word<Choice>({ key, options, field = null, ...input }: WordInput<Choice>): Part<Choice> {
  const chosen = input.text ?? options.find((option) => option.isSelected)?.label;
  const isMissing = chosen === undefined || chosen === "";
  return { kind: "word", key, text: isMissing ? "escolha" : chosen, isMissing, options, field };
}

/** Uma opção para cada valor de um ajuste, na ordem dada. */
function choices<Settings, Key extends keyof Settings>(
  settings: Settings,
  key: Key,
  labels: ReadonlyArray<readonly [Settings[Key], string]>,
): Array<Option<Settings>> {
  return labels.map(([value, label]) => ({
    label,
    isSelected: settings[key] === value,
    choice: { ...settings, [key]: value },
  }));
}

function milestoneWord<Settings extends { milestoneId: string | null }>(
  settings: Settings,
  milestones: readonly Milestone[],
  noneLabel: string,
  prefix = "",
): Part<Settings> {
  return word({
    key: "milestone",
    options: choices(settings, "milestoneId", [
      [null, noneLabel],
      ...milestones.map(({ id, title }) => [id, `${prefix}${title}`] as const),
    ]),
  });
}

/** O nome do que chegou ou um texto que a pessoa escreve. */
function writtenWord<Key extends string, Settings extends Record<Key, string | null>>(
  settings: Settings,
  key: Key,
  fieldLabel: string,
): Part<Settings> {
  const written: string | null = settings[key];
  const withText = (value: string | null): Settings => ({ ...settings, [key]: value });
  return word({
    key,
    text: written === null ? undefined : written.trim() === "" ? "" : `“${written}”`,
    options: [
      { label: "o nome do que chegou", isSelected: written === null, choice: withText(null) },
      { label: "outro texto", isSelected: written !== null, choice: withText(written ?? "") },
    ],
    field:
      written === null
        ? null
        : { kind: "text", label: fieldLabel, value: written, choiceOf: withText },
  });
}

const DAILY_TIMES = ["08:00", "12:00", "18:00"];

/** "08:00" vira "8:00". */
const shortTime = (time: string) => time.replace(/^0/, "");

/** O que se precisa saber de fora para escrever uma frase. */
export type PhraseContext = {
  milestones: readonly Milestone[];
  tasks: ReadonlyArray<{ id: string; title: string }>;
};

/** Uma palavra só em destaque: quem a muda é a folha, num campo próprio. */
const chosen = <Choice>(key: string, value: string | undefined): Part<Choice> =>
  word({ key, options: [], text: value ?? "" });

const titleOf = (tasks: PhraseContext["tasks"], taskId: string | null) =>
  tasks.find((task) => task.id === taskId)?.title;

/** Como cada escolha do Trigger de Tarefa se lê, antes e depois do nome da tarefa. */
const TASK_EVENT_PHRASES: Record<TaskTriggerEvent, readonly [string, string]> = {
  completed: ["Quando a tarefa ", " for concluída"],
  reopened: ["Quando a tarefa ", " for reaberta"],
  "due-changed": ["Quando a tarefa ", " mudar de prazo"],
  "amount-changed": ["Quando a tarefa ", " mudar de valor"],
  "due-soon": ["Quando o prazo da tarefa ", " estiver chegando"],
};

export const DAYS_BEFORE_LABELS = [
  [0, "no próprio dia"],
  [1, "1 dia antes"],
  [3, "3 dias antes"],
  [7, "7 dias antes"],
] as const;

function actionValueText({ operation, value }: FlowSettingsOf<"task-action">): string | undefined {
  if (value === null || value.from === "field")
    return value?.name && `o que vier em “${value.name}”`;
  if (value.value === "") return undefined;
  return operation === "change-amount"
    ? Money.ofCents(Math.round(Number(value.value) * 100)).format()
    : describeDay(String(value.value), localToday()).toLowerCase();
}

type PhraseMaker<Type extends FlowNodeType> = (
  settings: FlowSettingsOf<Type>,
  context: PhraseContext,
) => Array<Part<FlowSettingsOf<Type>>>;

const PHRASES: { [Type in Exclude<FlowNodeType, "node">]: PhraseMaker<Type> } = {
  "task-created": (settings, { milestones }) => [
    text("Quando eu criar uma tarefa em "),
    milestoneWord(settings, milestones, "qualquer milestone"),
  ],
  "task-closed": (settings, { milestones }) => [
    text("Quando eu concluir uma tarefa de "),
    milestoneWord(settings, milestones, "qualquer milestone"),
  ],
  daily: (settings) => [
    text("Todo dia, às "),
    word({
      key: "time",
      text: shortTime(settings.time),
      options: choices(
        settings,
        "time",
        DAILY_TIMES.map((time) => [time, shortTime(time)] as const),
      ),
      field: {
        kind: "time",
        label: "Outro horário",
        value: settings.time,
        choiceOf: (time) => (time === "" ? null : { time }),
      },
    }),
  ],
  "task-trigger": ({ taskId, event }, { tasks }) => {
    if (event === null) return [text("Quando a tarefa "), chosen("task", titleOf(tasks, taskId))];
    const [before, after] = TASK_EVENT_PHRASES[event];
    return [text(before), chosen("task", titleOf(tasks, taskId)), text(after)];
  },
  "task-action": (settings, { tasks }) => {
    const { operation, target } = settings;
    if (operation === null) return [chosen("operation", undefined)];
    const task = target.from === "flow" ? "a tarefa que chegou" : titleOf(tasks, target.taskId);
    if (operation === "complete") return [text("Concluir "), chosen("task", task)];
    const what = operation === "change-due-date" ? "o prazo" : "o valor";
    return [
      text(`Mudar ${what} de `),
      chosen("task", task),
      text(" para "),
      chosen("value", actionValueText(settings)),
    ];
  },
  "create-task": (settings, { milestones }) => [
    text("Criar uma tarefa "),
    milestoneWord(settings, milestones, "sem milestone", "em "),
    text(", com "),
    writtenWord(settings, "title", "Nome da tarefa"),
    text(", "),
    word({
      key: "due",
      options: choices(settings, "hasReceivedDueDate", [
        [false, "sem prazo"],
        [true, "com o prazo que chegou"],
      ]),
    }),
    text(", "),
    word({
      key: "money",
      options: choices(settings, "hasReceivedMoney", [
        [false, "sem valor"],
        [true, "com o valor que chegou"],
      ]),
    }),
    text(" e "),
    word({
      key: "closed",
      options: choices(settings, "isBornClosed", [
        [false, "aberta"],
        [true, "já fechada"],
      ]),
    }),
  ],
  notify: (settings) => [
    text("Me avisar "),
    word({
      key: "time",
      options: choices(settings, "time", [
        ["now", "agora"],
        ["at-18", "às 18:00"],
        ["tomorrow-morning", "amanhã, às 8:00"],
      ]),
    }),
    text(": "),
    writtenWord(settings, "text", "Texto do aviso"),
  ],
};

/** O primeiro comentário do código, que é como a pessoa conta o que ele faz. */
function codePhrase({ settings }: FlowNodeOf<"node">, error: string | null) {
  if (error !== null) return text("O código tem um erro", true);
  return text(/^\s*\/\/\s*(.+)/.exec(settings.body)?.[1] ?? "Seu código");
}

function withNode<Settings>(part: Part<Settings>, node: FlowNode): PhrasePart {
  if (part.kind === "text") return part;
  // Os ajustes saíram da frase deste mesmo bloco: o tipo continua certo.
  const nodeWith = (settings: Settings) => ({ ...node, settings }) as unknown as FlowNode;
  const { field } = part;
  return {
    ...part,
    options: part.options.map((option) => ({ ...option, choice: nodeWith(option.choice) })),
    field:
      field === null
        ? null
        : {
            ...field,
            choiceOf(value) {
              const settings = field.choiceOf(value);
              return settings === null ? null : nodeWith(settings);
            },
          },
  };
}

export function phraseOf(
  { node, error }: Pick<InspectedBlock, "node" | "error">,
  context: PhraseContext,
): PhrasePart[] {
  if (node.type === "node") return [codePhrase(node, error)];
  const makePhrase = PHRASES[node.type] as PhraseMaker<typeof node.type>;
  return makePhrase(node.settings as never, context).map((part) => withNode(part, node));
}
