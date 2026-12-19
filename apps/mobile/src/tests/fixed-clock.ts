import type { Clock } from "@/infra/clock";

/** Relógio parado em um dia, para testes. */
export class FixedClock implements Clock {
  private readonly day: string;

  constructor(day: string) {
    this.day = day;
  }

  now(): Date {
    return new Date(`${this.day}T12:00:00`);
  }

  today(): string {
    return this.day;
  }
}
