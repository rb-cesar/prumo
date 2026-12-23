// Sorteio com semente: a mesma semente dá a mesma sequência.

export function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const between = (lowest, highest) => lowest + Math.floor(next() * (highest - lowest + 1));
  return {
    next,
    between,
    chance: (probability) => next() < probability,
    pick: (list) => list[between(0, list.length - 1)],
    /** Escolhe um valor de `[[peso, valor], ...]`, na proporção dos pesos. */
    share: (table) => {
      const total = table.reduce((sum, [weight]) => sum + weight, 0);
      let draw = next() * total;
      for (const [weight, value] of table) {
        draw -= weight;
        if (draw <= 0) return value;
      }
      return table[0][1];
    },
  };
}
