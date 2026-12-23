// Contas do relatório de uma prova. Regra pura.

export const countBy = (values) =>
  values.reduce((counts, value) => {
    counts[value] = (counts[value] ?? 0) + 1;
    return counts;
  }, {});

export const verdictsOf = (results) => ({
  certa: 0,
  incompleta: 0,
  errada: 0,
  ...countBy(results.map((result) => result.verdict)),
});

export const problemsOf = (results) => countBy(results.flatMap((result) => result.problems));

/** "certas/total" de cada grupo de frases. */
export function rightByGroup(results) {
  const groups = [...new Set(results.map((result) => result.grupo))];
  return Object.fromEntries(
    groups.map((group) => {
      const inGroup = results.filter((result) => result.grupo === group);
      const right = inGroup.filter((result) => result.verdict === "certa").length;
      return [group, `${right}/${inGroup.length}`];
    }),
  );
}
