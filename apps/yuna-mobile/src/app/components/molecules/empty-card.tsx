import { Text } from "@/app/components/atoms/text";
import { Card } from "./card";

export type EmptyText = { title: string; hint: string };

export function EmptyCard({ title, hint }: EmptyText) {
  return (
    <Card>
      <Text variant="strong">{title}</Text>
      <Text variant="muted">{hint}</Text>
    </Card>
  );
}
