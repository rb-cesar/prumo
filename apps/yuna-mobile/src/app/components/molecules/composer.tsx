import { Pressable, View } from "react-native";
import { Icon } from "@/app/components/atoms/icon";
import { Input } from "@/app/components/atoms/input";

type Props = {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
};

/** A caixa de pedir para a Yuna. */
export function Composer({ placeholder, value, onChange, onSend }: Props) {
  return (
    <View className="mx-3 mb-2 flex-row items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-3.5 pr-1">
      <Input
        accessibilityLabel="Pedido para a Yuna"
        className="flex-1"
        placeholder={placeholder}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSend}
        returnKeyType="send"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Enviar"
        onPress={onSend}
        className="h-11 w-11 items-center justify-center rounded-full bg-accent"
      >
        <Icon name="arrow-right" color="on-accent" />
      </Pressable>
    </View>
  );
}
