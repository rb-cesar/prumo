import type { Clock } from "./clock.ts";

/** O relógio do servidor, com o "hoje" no fuso da pessoa: o servidor costuma estar em UTC. */
export class SystemClock implements Clock {
  private readonly dayFormat: Intl.DateTimeFormat;

  constructor(timeZone: string) {
    // O formato de data da Suécia é `AAAA-MM-DD`.
    this.dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short" });
  }

  now(): Date {
    return new Date();
  }

  today(): string {
    return this.dayFormat.format(this.now());
  }
}
