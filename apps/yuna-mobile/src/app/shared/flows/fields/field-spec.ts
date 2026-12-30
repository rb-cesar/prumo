/*
 * Um campo de um passo: como se lê dos ajustes do bloco e como se grava neles. A tela só conhece este
 * contrato; um serviço novo é um arquivo novo aqui.
 */

import type { FieldKinds } from "../source-text";
import { parseText, parseValue, writtenOf } from "../source-text";

export type Settings = Record<string, unknown>;

export type Option = { value: string; label: string };
export type Named = { id: string; name: string };

/** O que os campos precisam saber do resto: o que chega e o que há para escolher. */
export type FieldContext = {
  kinds: FieldKinds;
  calendars: Named[];
  spreadsheets: Named[];
  repositories: string[];
  tasks: Named[];
  milestones: Named[];
};

type Base = { key: string; label: string };

export type TextSpec = Base & {
  input: "text";
  placeholder?: string | undefined;
  multiline?: boolean | undefined;
  read: (settings: Settings) => string;
  write: (settings: Settings, written: string, context: FieldContext) => Settings;
};

export type ChoiceSpec = Base & {
  input: "choice";
  options: Option[];
  /** O que dizer quando não há o que escolher. */
  emptyHint?: string | undefined;
  read: (settings: Settings) => string;
  write: (settings: Settings, value: string) => Settings;
};

export type DaysSpec = Base & {
  input: "weekdays";
  read: (settings: Settings) => number[];
  write: (settings: Settings, days: number[]) => Settings;
};

/** Uma linha por coluna da planilha ou por linha do arquivo. */
export type RowsSpec = Base & {
  input: "rows";
  itemLabel: string;
  read: (settings: Settings) => string[];
  write: (settings: Settings, rows: string[], context: FieldContext) => Settings;
};

export type FieldSpec = TextSpec | ChoiceSpec | DaysSpec | RowsSpec;

type TextExtras = { placeholder?: string; multiline?: boolean };

const sourceAt = (settings: Settings, key: string) => settings[key] as never;

/** Um texto, que pode misturar o que se escreve com `{dados}`. */
export const textField = (key: string, label: string, extras: TextExtras = {}): TextSpec => ({
  input: "text",
  key,
  label,
  ...extras,
  read: (settings) => writtenOf(sourceAt(settings, key)),
  write: (settings, written, { kinds }) => ({ ...settings, [key]: parseText(written, kinds) }),
});

/** Uma data, hora ou número: escrito ou um `{dado}` sozinho. */
export const valueField = (
  key: string,
  label: string,
  kind: "text" | "date" | "time" | "number",
  placeholder?: string,
): TextSpec => ({
  input: "text",
  key,
  label,
  placeholder,
  read: (settings) => writtenOf(sourceAt(settings, key)),
  write: (settings, written) => ({ ...settings, [key]: parseValue(written, kind) }),
});

/** Uma escolha que é o próprio valor do ajuste; `""` é `null`. */
export const choiceField = (
  key: string,
  label: string,
  options: Option[],
  emptyHint?: string,
): ChoiceSpec => ({
  input: "choice",
  key,
  label,
  options,
  emptyHint,
  read: (settings) => String(settings[key] ?? ""),
  write: (settings, value) => ({ ...settings, [key]: value === "" ? null : value }),
});

/** Uma agenda ou planilha: o ajuste guarda o id e o nome. */
export const namedField = (
  key: string,
  label: string,
  items: Named[],
  emptyHint: string,
): ChoiceSpec => ({
  input: "choice",
  key,
  label,
  emptyHint,
  options: items.map(({ id, name }) => ({ value: id, label: name })),
  read: (settings) => (settings[key] as Named | null | undefined)?.id ?? "",
  write: (settings, value) => ({
    ...settings,
    [key]: items.find((item) => item.id === value) ?? null,
  }),
});

export const rowsField = (key: string, label: string, itemLabel: string): RowsSpec => ({
  input: "rows",
  key,
  label,
  itemLabel,
  read: (settings) => ((settings[key] as never[] | undefined) ?? []).map((row) => writtenOf(row)),
  write: (settings, rows, { kinds }) => ({
    ...settings,
    [key]: rows.map((row) => parseText(row, kinds)),
  }),
});

export const options = (pairs: Record<string, string>): Option[] =>
  Object.entries(pairs).map(([value, label]) => ({ value, label }));

export const namedOptions = (items: Named[]): Option[] =>
  items.map(({ id, name }) => ({ value: id, label: name }));
