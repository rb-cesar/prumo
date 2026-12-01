import { type FinanceActionDeps, FinanceActions } from "./finance/finance-actions";
import { type TaskActionDeps, TaskActions } from "./tasks/task-actions";

/** O que as actions do app usam. Cada grupo novo acrescenta o que precisar. */
export type AppActionDeps = FinanceActionDeps & TaskActionDeps;

/**
 * Monta os grupos de actions do app, sem misturá-los. Chamado uma vez, onde o app liga os serviços
 * (`main.tsx`); os testes chamam com dados falsos.
 */
export function createAppActions(deps: AppActionDeps) {
  return {
    finance: new FinanceActions(deps),
    tasks: new TaskActions(deps),
  };
}

export type AppActions = ReturnType<typeof createAppActions>;
