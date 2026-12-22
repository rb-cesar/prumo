/* Os avisos do celular nos testes: ficam guardados aqui, em vez de aparecer. */

type Notice = { id: string; text: string; showAt: string | null };

export class TestNotifier {
  sent: Notice[] = [];
  hasPermission = true;

  reset(): void {
    this.sent = [];
    this.hasPermission = true;
  }

  askPermission = async (): Promise<boolean> => this.hasPermission;
  isAllowed = async (): Promise<boolean> => this.hasPermission;
  send = async (notice: Notice): Promise<void> => {
    this.sent.push(notice);
  };
}

export const testNotifier = new TestNotifier();
