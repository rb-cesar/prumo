import type { Clock } from "./clock.ts";

/** "Hoje" no fuso da pessoa, já que o servidor roda em UTC. */
export class SystemClock implements Clock {
  private readonly dayFormat: Intl.DateTimeFormat;

  readonly timeZone: string;

  constructor(timeZone: string) {
    this.timeZone = timeZone;
    // sv-SE formata como AAAA-MM-DD.
    this.dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short" });
  }

  now(): Date {
    return new Date();
  }

  today(): string {
    return this.dayFormat.format(this.now());
  }
}
