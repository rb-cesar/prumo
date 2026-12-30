import { Text as NativeText, type TextProps } from "react-native";

const VARIANTS = {
  title: "font-sora text-[22px] leading-[30px] text-ink",
  /** O título de dentro de um item, com o ícone ao lado. */
  header: "font-sora text-[18px] leading-[24px] text-ink",
  heading: "font-sora text-[14px] leading-[20px] text-ink",
  body: "font-manrope text-[14px] leading-[20px] text-ink",
  strong: "font-manrope-bold text-[14px] leading-[20px] text-ink",
  muted: "font-manrope text-[12px] leading-[17px] text-muted",
  danger: "font-manrope-semibold text-[13px] leading-[18px] text-danger",
};

const COLOR = /\btext-(ink|muted|accent|on-accent|expense|danger)\b/;

type Props = TextProps & { variant?: keyof typeof VARIANTS };

export function Text({ variant = "body", className = "", ...props }: Props) {
  // Quem pede uma cor tira a da variante: com as duas, quem ganha é a ordem do CSS, não a do texto.
  const base = COLOR.test(className) ? VARIANTS[variant].replace(COLOR, "") : VARIANTS[variant];
  return <NativeText className={`${base} ${className}`} {...props} />;
}
