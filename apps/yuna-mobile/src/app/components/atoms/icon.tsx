import Feather from "@expo/vector-icons/Feather";
import type { ComponentProps } from "react";
import { colors } from "@/app/styles/tokens";

export type IconName = ComponentProps<typeof Feather>["name"];

type Props = { name: IconName; size?: number; color?: keyof typeof colors };

export function Icon({ name, size = 20, color = "muted" }: Props) {
  return <Feather name={name} size={size} color={colors[color]} />;
}
