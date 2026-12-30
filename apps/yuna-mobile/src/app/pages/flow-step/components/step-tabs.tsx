import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";

export type StepTab = "input" | "settings" | "output";

const TABS: { value: StepTab; label: string }[] = [
  { value: "input", label: "Entrada" },
  { value: "settings", label: "Parâmetros" },
  { value: "output", label: "Saída" },
];

type Props = { tabs: StepTab[]; chosen: StepTab; onChoose: (tab: StepTab) => void };

export function StepTabs({ tabs, chosen, onChoose }: Props) {
  return (
    <View className="flex-row rounded-full border border-line p-[3px]">
      {TABS.filter((tab) => tabs.includes(tab.value)).map((tab) => (
        <Touchable
          key={tab.value}
          accessibilityRole="tab"
          accessibilityState={{ selected: chosen === tab.value }}
          onPress={() => onChoose(tab.value)}
          className={`min-h-[38px] flex-1 items-center justify-center rounded-full ${chosen === tab.value ? "bg-accent-soft" : ""}`}
        >
          <Text variant="strong" className={chosen === tab.value ? "text-accent" : "text-muted"}>
            {tab.label}
          </Text>
        </Touchable>
      ))}
    </View>
  );
}
