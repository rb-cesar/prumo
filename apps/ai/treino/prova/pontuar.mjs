// Compara os cartões que apareceriam com os que deveriam aparecer. Regra pura: sem arquivo nem rede.

/**
 * "certa": os cartões saem como deveriam.
 * "incompleta": falta preencher algum campo, e o cartão pediria à pessoa.
 * "errada": veio coisa preenchida errada, ou cartão a mais ou a menos.
 */
export function judge(expectedExpenses, draftedExpenses) {
  if (draftedExpenses.length > expectedExpenses.length) {
    return { verdict: "errada", problems: ["cartão a mais"] };
  }
  if (draftedExpenses.length < expectedExpenses.length) {
    return { verdict: "errada", problems: ["cartão faltando"] };
  }

  const wrong = [];
  const blank = [];
  expectedExpenses.forEach((expected, position) => {
    const drafted = draftedExpenses[position];
    const expectedCents = expected.valor === null ? null : Math.round(expected.valor * 100);

    if (drafted.amountInCents !== expectedCents) {
      if (drafted.amountInCents === null) blank.push("valor em branco");
      else wrong.push(expectedCents === null ? "valor inventado" : "valor errado");
    }
    if (!expected.envelope.includes(drafted.envelopeName)) {
      if (drafted.envelopeName === null) blank.push("envelope em branco");
      else wrong.push("envelope errado");
    }
  });

  const problems = [...new Set([...wrong, ...blank])];
  if (wrong.length > 0) return { verdict: "errada", problems };
  return { verdict: blank.length > 0 ? "incompleta" : "certa", problems };
}
