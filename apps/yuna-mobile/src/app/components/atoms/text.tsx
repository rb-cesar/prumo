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

/* Quem pede cor ou tamanho tira os da variante: com os dois, quem ganha é a ordem do CSS. */
const OVERRIDES = [/\btext-(ink|muted|accent|on-accent|expense|danger)\b/, /\btext-\[\d+px\]/];

const baseOf = (variant: string, className: string) =>
  OVERRIDES.reduce((base, rule) => (rule.test(className) ? base.replace(rule, "") : base), variant);

type Props = TextProps & { variant?: keyof typeof VARIANTS };

export function Text({ variant = "body", className = "", ...props }: Props) {
  return (
    <NativeText className={`${baseOf(VARIANTS[variant], className)} ${className}`} {...props} />
  );
}
