/** O nome de um fluxo novo: "Fluxo 1", "Fluxo 2" e assim por diante, sem repetir os que existem. */
export function newFlowName(takenNames: readonly string[]): string {
  let number = takenNames.length + 1;
  while (takenNames.includes(`Fluxo ${number}`)) number += 1;
  return `Fluxo ${number}`;
}
