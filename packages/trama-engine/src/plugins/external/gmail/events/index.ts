import { createExternalEventFactory } from "../../../../external/external-event-factory.ts";
import { emailReceived } from "./email-received.ts";

export type { EmailItem } from "./email-received.ts";

export const emailEventFactory = createExternalEventFactory([emailReceived]);
