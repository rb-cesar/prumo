import { colorCode } from "./code-colors";

type CodeTextProps = { code: string; argumentNames?: readonly string[] };

/** Um trecho de código com cores. */
export function CodeText({ code, argumentNames = [] }: CodeTextProps) {
  return colorCode(code, argumentNames).map(({ text, kind }, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: os pedaços só existem pela ordem no texto
    <span key={index} data-code={kind}>
      {text}
    </span>
  ));
}
