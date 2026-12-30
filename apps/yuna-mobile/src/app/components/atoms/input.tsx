import { TextInput, type TextInputProps } from "react-native";
import { colors } from "@/app/styles/tokens";

export function Input({ className = "", ...props }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      className={`min-h-11 font-manrope text-[14px] text-ink ${className}`}
      {...props}
    />
  );
}
