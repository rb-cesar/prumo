import { describeDay } from "@prumo/shared/helpers/day-labels";
import { formatIsoDate, parseIsoDate } from "@prumo/shared/helpers/iso-date";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Pressable, View } from "react-native";
import { Icon } from "@/app/components/atoms/icon";
import { Text } from "@/app/components/atoms/text";

type Props = {
  label: string;
  /** `AAAA-MM-DD`; vazio é "sem prazo". */
  value: string;
  today: string;
  onChange: (value: string) => void;
};

/** O prazo, escolhido no calendário do próprio celular. */
export function DateField({ label, value, today, onChange }: Props) {
  const open = () => {
    const day = parseIsoDate(value === "" ? today : value);
    DateTimePickerAndroid.open({
      // O calendário trabalha no fuso do celular; o meio-dia não vira o dia.
      value: new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 12),
      onChange: (event, chosen) => {
        if (event.type !== "set" || chosen === undefined) return;
        const utc = Date.UTC(chosen.getFullYear(), chosen.getMonth(), chosen.getDate());
        onChange(formatIsoDate(new Date(utc)));
      },
    });
  };

  return (
    <View className="flex-row items-center rounded-[10px] border border-line px-3 py-1.5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={open}
        className="flex-1"
      >
        <Text variant="muted">{label}</Text>
        <Text variant="strong">{value === "" ? "Sem prazo" : describeDay(value, today)}</Text>
      </Pressable>
      {value === "" ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tirar o prazo"
          onPress={() => onChange("")}
          hitSlop={12}
        >
          <Icon name="x" />
        </Pressable>
      )}
    </View>
  );
}
