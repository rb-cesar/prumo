type Listener = () => void;

/** Avisa, na hora, que alguma tarefa mudou. O que mudou está em `task_events`. */
export class TaskActivity {
  private readonly listeners = new Set<Listener>();

  /** Devolve a função que para de ouvir. */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  announce(): void {
    for (const listener of this.listeners) listener();
  }
}

/** Um só, porque quem grava e quem ouve não se conhecem. */
export const taskActivity = new TaskActivity();
