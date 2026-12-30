// Os itens de pesquisar, mudar, apagar e criar milestone. Os de criar tarefa e gasto ficam em itens.mjs.

/** O que a pessoa disse para achar o registro. Vazio ou `null` é "não disse". */
export const target = ({
  type = null,
  name = "",
  days = null,
  status = null,
  amount = null,
} = {}) => ({
  type,
  name,
  days,
  status,
  amount,
});

export const findItem = (sourceText, wanted) => ({
  sourceText,
  action: "find",
  target: target(wanted),
});

export const deleteItem = (sourceText, wanted) => ({
  sourceText,
  action: "delete",
  target: target(wanted),
});

/** Em `changes` só entra o que muda. Campo com `null` é "tirar": tirar o prazo, tirar o valor. */
export const updateItem = (sourceText, wanted, changes) => ({
  sourceText,
  action: "update",
  target: target(wanted),
  changes,
});

export const milestoneItem = (sourceText, title, days = null) => ({
  sourceText,
  action: "createMilestone",
  description: title,
  days,
});
