import { useState } from "react";
import { View } from "react-native";
import { Input } from "@/app/components/atoms/input";
import { Text } from "@/app/components/atoms/text";
import { MONO } from "@/app/styles/mono";

type Props = { names: string[]; body: string; onChange: (body: string) => void };

/** Só o corpo se escreve: a primeira linha é montada com o que chega. */
export function CodeEditor({ names, body, onChange }: Props) {
  const [written, setWritten] = useState(body);
  return (
    <View className="gap-1.5 rounded-xl border border-line bg-code p-2.5">
      <Text variant="muted" style={MONO}>{`function tratar({ ${names.join(", ")} }) {`}</Text>
      <Input
        accessibilityLabel="Código"
        value={written}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        textAlignVertical="top"
        className="min-h-[130px] rounded-lg border border-line bg-surface p-2.5"
        style={MONO}
        onChangeText={(next) => {
          setWritten(next);
          onChange(next);
        }}
      />
      <Text variant="muted" style={MONO}>
        {"}"}
      </Text>
    </View>
  );
}
