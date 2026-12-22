import { formatLocalDate } from "../helpers/local-moment";
import type { Clock } from "./clock";

/** O relógio do aparelho. */
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }

  today(): string {
    return formatLocalDate(this.now());
  }
}
