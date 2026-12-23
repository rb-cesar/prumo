/* O voltar do celular nos testes: `press` aperta, e `timesLeft` conta as saídas do app. */

export class TestAndroidBack {
  timesLeft = 0;
  private listeners = new Set<() => void>();

  reset(): void {
    this.timesLeft = 0;
    this.listeners.clear();
  }

  listen = (onBack: () => void): (() => void) => {
    this.listeners.add(onBack);
    return () => void this.listeners.delete(onBack);
  };
  leave = (): void => {
    this.timesLeft += 1;
  };
  press = (): void => {
    for (const onBack of this.listeners) onBack();
  };
}

export const testAndroidBack = new TestAndroidBack();
