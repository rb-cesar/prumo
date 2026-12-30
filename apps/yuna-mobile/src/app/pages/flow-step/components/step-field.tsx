/* Um campo do passo. Cada tipo de campo tem o seu desenho; todos gravam pelo mesmo contrato. */

import { useState } from "react";
import { View } from "react-native";
import type { FlowData } from "trama-engine/editor";
import { Button } from "@/app/components/atoms/button";
import { Chip } from "@/app/components/atoms/chip";
import { Text } from "@/app/components/atoms/text";
import { Field } from "@/app/components/molecules/field";
import { OptionChips } from "@/app/components/molecules/option-chips";
import type { FieldContext, FieldSpec } from "@/app/shared/flows/fields";
import type { DaysSpec, RowsSpec, Settings, TextSpec } from "@/app/shared/flows/fields/field-spec";
import { previewOf } from "@/app/shared/flows/source-text";

type Shared = {
  settings: Settings;
  context: FieldContext;
  /** O exemplo com que se mostra como o campo fica. */
  sample: FlowData;
  onChange: (settings: Settings) => void;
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
  const preview = previewOf(value, sample);

  return (
    <View className="gap-1">
      <Field
        label={label}
        value={value}
        placeholder={placeholder}
        multiline={multiline ?? false}
        autoCapitalize="none"
        onChangeText={onChange}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
      />
      {preview === null ? null : <Text variant="muted">Fica: {preview}</Text>}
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

function TextRow({ spec, settings, context, sample, onChange }: Shared & { spec: TextSpec }) {
  const [written, setWritten] = useState(() => spec.read(settings));
  return (
    <Written
      label={spec.label}
      value={written}
      placeholder={spec.placeholder}
      multiline={spec.multiline}
      names={Object.keys(context.kinds)}
      sample={sample}
      onChange={(value) => {
        setWritten(value);
        onChange(spec.write(settings, value, context));
      }}
    />
  );
}

function RowsRow({ spec, settings, context, sample, onChange }: Shared & { spec: RowsSpec }) {
  const [rows, setRows] = useState(() => {
    const saved = spec.read(settings);
    return saved.length === 0 ? [""] : saved;
  });
  const change = (next: string[]) => {
    setRows(next);
    onChange(spec.write(settings, next, context));
  };

  return (
    <View className="gap-2">
      <Text variant="heading">{spec.label}</Text>
      {rows.map((row, index) => (
        <Written
          // biome-ignore lint/suspicious/noArrayIndexKey: a posição é a coluna.
          key={index}
          label={`${spec.itemLabel} ${index + 1}`}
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

const DAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function DaysRow({ spec, settings, onChange }: Shared & { spec: DaysSpec }) {
  const chosen = spec.read(settings);
  const toggle = (day: number) =>
    chosen.includes(day) ? chosen.filter((other) => other !== day) : [...chosen, day].sort();

  return (
    <View className="gap-1">
      <Text variant="muted">{spec.label}</Text>
      <View className="flex-row flex-wrap gap-1">
        {DAYS.map((label, day) => (
          <Chip
            key={label}
            label={label}
            isSelected={chosen.includes(day)}
            onPress={() => onChange(spec.write(settings, toggle(day)))}
          />
        ))}
      </View>
    </View>
  );
}

export function StepField({ spec, ...shared }: Shared & { spec: FieldSpec }) {
  if (spec.input === "text") return <TextRow spec={spec} {...shared} />;
  if (spec.input === "rows") return <RowsRow spec={spec} {...shared} />;
  if (spec.input === "weekdays") return <DaysRow spec={spec} {...shared} />;
  const { settings, onChange } = shared;
  return (
    <View className="gap-1">
      <Text variant="muted">{spec.label}</Text>
      {spec.options.length === 0 ? (
        <Text variant="muted">{spec.emptyHint ?? "Nada para escolher ainda."}</Text>
      ) : (
        <OptionChips
          options={spec.options}
          value={spec.read(settings)}
          onChange={(value) => onChange(spec.write(settings, value))}
        />
      )}
    </View>
  );
}
