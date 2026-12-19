import type { Clock } from "../infra/clock.ts";

/** Um relógio parado, que o teste adianta quando precisa. */
export class FixedClock implements Clock {
  private instant: Date;

  constructor(isoInstant = "2026-12-19T12:00:00.000Z") {
    this.instant = new Date(isoInstant);
  }

  now(): Date {
    return this.instant;
  }

  moveTo(isoInstant: string): void {
    this.instant = new Date(isoInstant);
  }
}
