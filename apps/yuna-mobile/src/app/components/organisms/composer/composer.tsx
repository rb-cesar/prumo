import { useEffect } from "react";
import { ActivityIndicator, Keyboard, View } from "react-native";
import { Appear } from "@/app/components/atoms/appear";
import { Input } from "@/app/components/atoms/input";
import { Text } from "@/app/components/atoms/text";
import { KeyboardFollower } from "@/app/components/molecules/keyboard-follower";
import { colors } from "@/app/styles/tokens";
import { ComposerButton } from "./composer-button";
import { useVoiceInput } from "./use-voice-input";
import { VoiceWave } from "./voice-wave";

const ROW = { flex: 1, flexDirection: "row", alignItems: "flex-end", gap: 6 } as const;

type Props = {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSend: (value: string) => void;
  /** Avisa quando começa e quando para de gravar. */
  onRecording?: (isRecording: boolean) => void;
};

/** A caixa de pedir para a Yuna, escrevendo ou falando. Só ela sobe com o teclado. */
export function Composer({ placeholder, value, onChange, onSend, onRecording }: Props) {
  const voice = useVoiceInput({ value, onChange, onSend });
  const send = () => {
    if (value.trim() === "") return;
    onSend(value);
    Keyboard.dismiss();
  };
  const isRecording = voice.status === "recording";

  useEffect(() => onRecording?.(isRecording), [isRecording, onRecording]);

  return (
    <KeyboardFollower>
      <View className="gap-1 bg-bg px-3 pb-2 pt-1">
        {voice.errorText === null ? null : (
          <Text variant="danger" className="px-2">
            {voice.errorText}
          </Text>
        )}
        <View className="flex-row items-end gap-1.5 rounded-[26px] border border-line bg-surface py-1 pl-3.5 pr-1">
          {isRecording ? (
            <Appear key="recording" style={ROW}>
              <ComposerButton icon="trash-2" label="Descartar o áudio" onPress={voice.discard} />
              <VoiceWave level={voice.level} />
              <ComposerButton icon="square" label="Parar de gravar" onPress={voice.finish} />
              <ComposerButton
                icon="arrow-right"
                label="Parar e enviar"
                onPress={() => void voice.finishAndSend()}
                isMain
              />
            </Appear>
          ) : (
            <Appear key="writing" style={ROW}>
              <Input
                accessibilityLabel="Pedido para a Yuna"
                className="max-h-28 flex-1"
                placeholder={voice.status === "transcribing" ? "Transcrevendo…" : placeholder}
                value={value}
                onChangeText={onChange}
                onSubmitEditing={send}
                returnKeyType="send"
                multiline
                submitBehavior="submit"
              />
              {voice.status === "transcribing" ? (
                <View className="h-11 w-11 items-center justify-center">
                  <ActivityIndicator color={colors.accent} />
                </View>
              ) : (
                <ComposerButton icon="mic" label="Falar" onPress={voice.start} />
              )}
              <ComposerButton icon="arrow-right" label="Enviar" onPress={send} isMain />
            </Appear>
          )}
        </View>
      </View>
    </KeyboardFollower>
  );
}
