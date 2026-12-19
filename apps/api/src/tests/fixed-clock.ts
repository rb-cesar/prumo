import type { Clock } from "../infra/clock.ts";

/** Um relógio parado num dia, que o teste muda quando precisa. */
export class FixedClock implements Clock {
  private day: string;

  constructor(day = "2026-12-19") {
    this.day = day;
  }

  now(): Date {
    return new Date(`${this.day}T12:00:00.000Z`);
  }

  today(): string {
    return this.day;
  }

  moveTo(day: string): void {
    this.day = day;
  }
}
