import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { View } from "react-native";
import { Icon } from "@/app/components/atoms/icon";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";

type Props = {
  label: string;
  /** `HH:MM`; vazio é sem hora. */
  value: string;
  /** O que aparece sem hora. Sem ele, a hora é obrigatória e não há como tirá-la. */
  empty?: string;
  onChange: (value: string) => void;
};

const twoDigits = (part: number) => String(part).padStart(2, "0");

/** A hora, escolhida no relógio do próprio celular. */
export function TimeField({ label, value, empty, onChange }: Props) {
  const open = () => {
    const [hours = 9, minutes = 0] = value === "" ? [] : value.split(":").map(Number);
    DateTimePickerAndroid.open({
      mode: "time",
      is24Hour: true,
      value: new Date(2000, 0, 1, hours, minutes),
      onChange: (event, chosen) => {
        if (event.type !== "set" || chosen === undefined) return;
        onChange(`${twoDigits(chosen.getHours())}:${twoDigits(chosen.getMinutes())}`);
      },
    });
  };

  return (
    <View className="flex-row items-center rounded-[10px] border border-line px-3 py-1.5">
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={open}
        className="flex-1 rounded-[8px]"
      >
        <Text variant="muted">{label}</Text>
        <Text variant="strong">{value === "" ? empty : value}</Text>
      </Touchable>
      {value === "" || empty === undefined ? null : (
        <Touchable
          accessibilityRole="button"
          accessibilityLabel="Tirar a hora"
          onPress={() => onChange("")}
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-full"
        >
          <Icon name="x" />
        </Touchable>
      )}
    </View>
  );
}
