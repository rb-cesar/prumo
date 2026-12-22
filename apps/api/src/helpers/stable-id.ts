import { createHash } from "node:crypto";

/** Um UUID que é sempre o mesmo para o mesmo texto (versão 8, dos UUIDs feitos pela aplicação). */
export function stableId(text: string): string {
  const digits = createHash("sha256").update(text).digest("hex");
  const parts = [
    digits.slice(0, 8),
    digits.slice(8, 12),
    `8${digits.slice(13, 16)}`,
    `8${digits.slice(17, 20)}`,
    digits.slice(20, 32),
  ];
  return parts.join("-");
}
