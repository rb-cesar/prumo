/** Uma fila: cada trabalho só começa quando o anterior termina, mesmo que ele falhe. */
export class SerialQueue {
  private last: Promise<unknown> = Promise.resolve();

  add<Result>(work: () => Promise<Result>): Promise<Result> {
    const result = this.last.then(work);
    this.last = result.catch(() => undefined);
    return result;
  }
}
