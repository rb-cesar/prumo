import { Text } from "@/app/components/atoms/text";
import { useTypedText } from "./use-typed-text";

export function ReplyText({ text, isNew }: { text: string; isNew: boolean }) {
  return <Text>{useTypedText(text, isNew)}</Text>;
}
