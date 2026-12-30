import { Text as NativeText, type TextProps } from "react-native";

const VARIANTS = {
  title: "font-sora text-[22px] leading-[30px] text-ink",
  heading: "font-sora text-[14px] leading-[20px] text-ink",
  body: "font-manrope text-[14px] leading-[20px] text-ink",
  strong: "font-manrope-bold text-[14px] leading-[20px] text-ink",
  muted: "font-manrope text-[12px] leading-[17px] text-muted",
  danger: "font-manrope-semibold text-[13px] leading-[18px] text-danger",
};

type Props = TextProps & { variant?: keyof typeof VARIANTS };

export function Text({ variant = "body", className = "", ...props }: Props) {
  return <NativeText className={`${VARIANTS[variant]} ${className}`} {...props} />;
}
