import { View } from "react-native";
import { Glyph } from "@/app/components/atoms/glyph";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";

type Choice = { label: string; path: string; onPress: () => void; isDanger?: boolean };

const WIDTH = 160;
const DANGER = "#FF9D8A";

/** As duas opções sobre um card ou um fio tocado. */
export function SelectionMenu({ x, y, choices }: { x: number; y: number; choices: Choice[] }) {
  return (
    <View
      className="absolute flex-row justify-center gap-1 rounded-[14px] border border-line bg-surface p-[3px]"
      style={{ left: x - WIDTH / 2, top: y - 62, width: WIDTH }}
    >
      {choices.map((choice) => (
        <Touchable
          key={choice.label}
          accessibilityRole="button"
          onPress={choice.onPress}
          className="min-h-12 w-[74px] items-center justify-center gap-0.5 rounded-xl"
        >
          <Glyph path={choice.path} size={18} {...(choice.isDanger ? { color: DANGER } : {})} />
          <Text
            variant="strong"
            className="text-[11px]"
            style={choice.isDanger ? { color: DANGER } : undefined}
          >
            {choice.label}
          </Text>
        </Touchable>
      ))}
    </View>
  );
}
