import { type Clock, formatLocalDate } from "./clock";

/** O relógio do aparelho. */
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }

  today(): string {
    return formatLocalDate(this.now());
  }
}
