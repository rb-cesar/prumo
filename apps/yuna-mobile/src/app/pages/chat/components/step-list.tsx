import { ActivityIndicator, Text as NativeText, View } from "react-native";
import { Icon } from "@/app/components/atoms/icon";
import { Text } from "@/app/components/atoms/text";
import type { Step, StepState } from "@/app/pages/chat/chat-page.mapper";
import { colors } from "@/app/styles/tokens";

function Mark({ state }: { state: StepState }) {
  if (state === "now") return <ActivityIndicator size={14} color={colors.accent} />;
  if (state === "done") return <Icon name="check-circle" size={14} color="accent" />;
  if (state === "failed") return <Icon name="x-circle" size={14} color="danger" />;
  return <Icon name="circle" size={14} color="line" />;
}

/** As etapas do "pensando", fora do balão: cada uma é riscada quando termina. */
export function StepList({ steps }: { steps: Step[] }) {
  return (
    <View className="gap-1.5 pl-10">
      {steps.map((step) => (
        <View key={step.id} className="flex-row items-center gap-2">
          <View className="h-4 w-4 items-center justify-center">
            <Mark state={step.state} />
          </View>
          <Text
            variant="muted"
            className={`flex-1 ${step.state === "done" ? "line-through" : ""} ${step.state === "now" ? "text-ink" : ""}`}
          >
            {step.label}
            {step.name === undefined ? null : (
              <NativeText style={{ fontFamily: "Manrope_700Bold" }}> {step.name}</NativeText>
            )}
          </Text>
        </View>
      ))}
    </View>
  );
}
