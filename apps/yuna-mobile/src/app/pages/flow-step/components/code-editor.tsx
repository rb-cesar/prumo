import { useState } from "react";
import { Platform, View } from "react-native";
import { Input } from "@/app/components/atoms/input";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";

const MONO = { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" };

type Props = { names: string[]; body: string; onChange: (body: string) => void };

/** Só o corpo se escreve: a primeira linha é montada com o que chega. */
export function CodeEditor({ names, body, onChange }: Props) {
  const [written, setWritten] = useState(body);
  return (
    <Card>
      <Text variant="muted" style={MONO}>{`function tratar({ ${names.join(", ")} }) {`}</Text>
      <View className="pl-3">
        <Input
          accessibilityLabel="Código"
          value={written}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          style={MONO}
          onChangeText={(next) => {
            setWritten(next);
            onChange(next);
          }}
        />
      </View>
      <Text variant="muted" style={MONO}>
        {"}"}
      </Text>
    </Card>
  );
}
