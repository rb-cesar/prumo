/**
 * Faz um trabalho agora e de tempos em tempos, sem começar um enquanto o anterior não termina. Devolve
 * como parar.
 */
export function repeatEvery(milliseconds: number, work: () => Promise<void>): () => void {
  let timer: NodeJS.Timeout | undefined;
  let isStopped = false;
  async function repeat(): Promise<void> {
    await work().catch((error) => console.error(error));
    if (!isStopped) timer = setTimeout(repeat, milliseconds);
  }
  void repeat();
  return () => {
    isStopped = true;
    clearTimeout(timer);
  };
}
