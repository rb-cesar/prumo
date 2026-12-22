/* Os avisos do celular nos testes: ficam guardados aqui, em vez de aparecer. */

import type { Notices } from "trama-engine";

type Notice = { id: string; text: string; at: Date | null };

export class TestNotifier implements Notices {
  sent: Notice[] = [];
  isAllowed = true;

  reset(): void {
    this.sent = [];
    this.isAllowed = true;
  }

  async askPermission(): Promise<boolean> {
    return this.isAllowed;
  }

  async send(notice: Notice): Promise<boolean> {
    if (this.isAllowed) this.sent.push(notice);
    return this.isAllowed;
  }
}

export const testNotifier = new TestNotifier();
