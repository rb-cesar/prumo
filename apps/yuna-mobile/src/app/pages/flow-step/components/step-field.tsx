/* Um campo do passo. Cada tipo de campo tem o seu desenho; todos gravam pelo mesmo contrato. */

import { useState } from "react";
import { View } from "react-native";
import {
  type Choice,
  choicesOf,
  type FlowData,
  type ParamContext,
  type ParamDescription,
  type ParamKind,
  previewOf,
  readParam,
  type Settings,
  type Written as WrittenValue,
  writeParam,
} from "trama-engine/editor";
import { Button } from "@/app/components/atoms/button";
import { Chip } from "@/app/components/atoms/chip";
import { Input } from "@/app/components/atoms/input";
import { Text } from "@/app/components/atoms/text";
import { Labeled } from "@/app/components/molecules/labeled";
import { ProfileShortcut } from "@/app/components/molecules/profile-shortcut";
import { SelectBox } from "@/app/components/molecules/select-box";
import { MONO } from "@/app/styles/mono";

type Shared = {
  param: ParamDescription;
  settings: Settings;
  context: ParamContext;
  /** O exemplo com que se mostra como o campo fica. */
  sample: FlowData;
  onChange: (settings: Settings) => void;
};

/** O que dizer quando não há o que escolher. */
const EMPTY_HINTS: Partial<Record<ParamKind, string>> = {
  calendar: "Conecte a Agenda no Perfil.",
  spreadsheet: "Só aparecem as planilhas criadas por aqui. Comece com “Criar planilha”.",
  repository: "Conecte o GitHub no Perfil.",
  "task-id": "Ainda não há tarefas.",
  "milestone-target": "Ainda não há milestones.",
  "milestone-id": "Ainda não há milestones.",
  "arriving-field": "Ligue um card antes deste.",
};

type WrittenProps = {
  label: string;
  value: string;
  placeholder?: string | undefined;
  multiline?: boolean | undefined;
  names: string[];
  sample: FlowData;
  onChange: (value: string) => void;
};

/** O texto com os dados que chegam à mão e o resultado logo embaixo. */
function Written({ names, sample, onChange, value, label, placeholder, multiline }: WrittenProps) {
  const [isFocused, setIsFocused] = useState(false);
  // As datas aparecem como se escrevem aqui: dia, mês e ano.
  const preview = previewOf(value, sample)?.replace(/(\d{4})-(\d{2})-(\d{2})/g, "$3/$2/$1") ?? null;

  return (
    <View className="gap-1">
      <Labeled label={label}>
        <Input
          accessibilityLabel={label}
          value={value}
          placeholder={placeholder}
          multiline={multiline ?? false}
          autoCapitalize="none"
          onChangeText={onChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className="rounded-[10px] border border-line bg-surface px-3"
          style={MONO}
        />
      </Labeled>
      {preview === null ? null : (
        <Text variant="muted" className="pl-0.5">
          Fica: <Text variant="strong">{preview}</Text>
        </Text>
      )}
      {isFocused && names.length > 0 ? (
        <View className="flex-row flex-wrap gap-1">
          {names.map((name) => (
            <Chip
              key={name}
              label={`{${name}}`}
              isSelected={false}
              onPress={() => onChange(`${value}{${name}}`)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Os que se escrevem sem usar dados. */
const WITHOUT_DATA = new Set(["clock", "plain"]);

function TextRow({ param, settings, context, sample, onChange }: Shared) {
  const [written, setWritten] = useState(() => readParam(param, settings) as string);
  return (
    <Written
      label={param.label}
      value={written}
      placeholder={param.example}
      multiline={param.multiline}
      names={WITHOUT_DATA.has(param.kind) ? [] : Object.keys(context.kinds)}
      sample={sample}
      onChange={(value) => {
        setWritten(value);
        onChange(writeParam(param, settings, value, context));
      }}
    />
  );
}

function RowsRow({ param, settings, context, sample, onChange }: Shared) {
  const [rows, setRows] = useState(() => {
    const saved = readParam(param, settings) as string[];
    return saved.length === 0 ? [""] : saved;
  });
  const change = (next: string[]) => {
    setRows(next);
    onChange(writeParam(param, settings, next, context));
  };

  return (
    <View className="gap-2">
      <Text variant="heading">{param.label}</Text>
      {rows.map((row, index) => (
        <Written
          // biome-ignore lint/suspicious/noArrayIndexKey: a posição é a coluna.
          key={index}
          label={`${param.itemLabel} ${index + 1}`}
          value={row}
          names={Object.keys(context.kinds)}
          sample={sample}
          onChange={(value) => change(rows.map((old, at) => (at === index ? value : old)))}
        />
      ))}
      <View className="flex-row gap-2">
        <Button variant="secondary" label="Mais uma" onPress={() => change([...rows, ""])} />
        {rows.length > 1 ? (
          <Button
            variant="secondary"
            label="Tirar a última"
            onPress={() => change(rows.slice(0, -1))}
          />
        ) : null}
      </View>
    </View>
  );
}

function DaysRow({ param, settings, context, onChange }: Shared) {
  const chosen = readParam(param, settings) as string[];
  const toggle = (day: string) =>
    chosen.includes(day) ? chosen.filter((other) => other !== day) : [...chosen, day];
  const write = (value: WrittenValue) => onChange(writeParam(param, settings, value, context));

  return (
    <SelectBox
      label={param.label}
      isMultiple
      empty="Todo dia"
      options={choicesOf(param, settings, context) ?? []}
      chosen={chosen}
      onPick={(day) => write(toggle(day))}
    />
  );
}

function ChoiceRow({ options, ...props }: Shared & { options: Choice[] }) {
  const { param, settings, context, onChange } = props;
  if (options.length === 0) {
    return (
      <Labeled label={param.label}>
        <Text variant="muted">{EMPTY_HINTS[param.kind] ?? "Nada para escolher ainda."}</Text>
        {param.kind === "calendar" || param.kind === "repository" ? <ProfileShortcut /> : null}
      </Labeled>
    );
  }
  return (
    <SelectBox
      label={param.label}
      options={options}
      chosen={[readParam(param, settings) as string]}
      onPick={(value) => onChange(writeParam(param, settings, value, context))}
    />
  );
}

export function StepField(props: Shared) {
  const { param, settings, context } = props;
  if (param.kind === "rows") return <RowsRow {...props} />;
  if (param.kind === "weekdays") return <DaysRow {...props} />;
  const options = choicesOf(param, settings, context);
  return options === null ? <TextRow {...props} /> : <ChoiceRow {...props} options={options} />;
}
