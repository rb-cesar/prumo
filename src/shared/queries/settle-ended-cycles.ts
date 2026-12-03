import type { Cycle } from "../../domain/tasks/cycle";
import { CycleSettlement } from "../../domain/tasks/cycle-settlement";
import type { Task } from "../../domain/tasks/task";
import type { CyclesRepository } from "../../repositories/cycles";
import type { TasksRepository } from "../../repositories/tasks";

/**
 * Lê as tarefas com os ciclos que acabaram já acertados (`CycleSettlement`), gravando o acerto.
 * Pode rodar em qualquer tela, quantas vezes for, que o resultado é o mesmo.
 */
export async function loadSettledTasks(
  data: { tasks: TasksRepository; cycles: CyclesRepository },
  currentCycle: Cycle,
): Promise<Task[]> {
  const settlement = CycleSettlement.of(await data.tasks.list(), currentCycle);
  const { endedCycles } = settlement;
  if (endedCycles.length > 0) await data.cycles.recordClosings(endedCycles);
  await Promise.all(settlement.changedTasks.map((task) => data.tasks.save(task)));
  return settlement.tasks;
}
