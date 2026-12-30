import { Text as NativeText, type TextProps } from "react-native";

const VARIANTS = {
  title: "font-display text-[22px] text-ink",
  heading: "font-heading text-[15px] text-ink",
  body: "font-body text-[14px] text-ink",
  strong: "font-bold text-[14px] text-ink",
  muted: "font-body text-[12px] text-muted",
  danger: "font-medium text-[13px] text-danger",
};

type Props = TextProps & { variant?: keyof typeof VARIANTS };

export function Text({ variant = "body", className = "", ...props }: Props) {
  return <NativeText className={`${VARIANTS[variant]} ${className}`} {...props} />;
}
