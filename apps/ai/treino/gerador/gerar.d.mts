export const LEAK_THRESHOLD: number;
export function createRandom(seed: number): {
  next(): number;
  between(lowest: number, highest: number): number;
  chance(probability: number): boolean;
  pick<Entry>(list: Entry[]): Entry;
};
