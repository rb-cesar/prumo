// Os itens que o modelo deve responder. Todos têm os mesmos campos, na mesma ordem do formato travado.

export const item = ({
  sourceText,
  action,
  description = "",
  amount = null,
  envelopeName = null,
  days = null,
  time = null,
  direction = null,
  done = null,
}) => ({ sourceText, action, description, amount, envelopeName, days, time, direction, done });

export const expenseItem = (sourceText, description, amount, envelopeName) =>
  item({ sourceText, action: "createExpense", description, amount, envelopeName });

export const unsupportedItem = (sourceText) => item({ sourceText, action: "unsupported" });

/** O sentido só vale com valor. `done` é verdadeiro quando a pessoa diz que já fez ou já recebeu. */
export const taskItem = (
  sourceText,
  title,
  { days = null, time = null, amount = null, direction = null, done = false } = {},
) =>
  item({
    sourceText,
    action: "createTask",
    description: title,
    amount,
    days,
    time,
    direction: amount === null ? null : direction,
    done,
  });
