import type { Clock } from "../infra/clock.ts";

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
