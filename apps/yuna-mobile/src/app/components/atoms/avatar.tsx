import { View } from "react-native";
import { Text } from "./text";

/** A marca da Yuna ao lado do que ela diz. A figura dela entra quando houver um desenho aprovado. */
export function Avatar() {
  return (
    <View className="h-8 w-8 items-center justify-center rounded-full border border-line bg-surface">
      <Text variant="heading" className="text-accent">
        Y
      </Text>
    </View>
  );
}
