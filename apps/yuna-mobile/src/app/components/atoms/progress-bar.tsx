import { View } from "react-native";

export function ProgressBar({ progress }: { progress: number }) {
  return (
    <View className="h-1.5 overflow-hidden rounded-full bg-line">
      <View className="h-full bg-accent" style={{ width: `${Math.round(progress * 100)}%` }} />
    </View>
  );
}
