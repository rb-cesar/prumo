/*
 * Os plugins ligados, um bloco por linha. Para criar um bloco: um arquivo na pasta do plugin e uma
 * linha aqui. A ordem é a em que aparecem para escolher no editor.
 */

import { dailyBlock } from "./clock/daily.block.ts";
import { createEventBlock } from "./google-calendar/create-event.block.ts";
import { eventChangedBlock } from "./google-calendar/event-changed.block.ts";
import { eventCreatedBlock } from "./google-calendar/event-created.block.ts";
import { eventStartingBlock } from "./google-calendar/event-starting.block.ts";
import { moveEventBlock } from "./google-calendar/move-event.block.ts";
import { conditionBlock } from "./logic/condition.block.ts";
import { scriptBlock } from "./logic/script.block.ts";
import { waitBlock } from "./logic/wait.block.ts";
import { notifyBlock } from "./notices/notify.block.ts";
import { changeDueDateBlock } from "./tasks/change-due-date.block.ts";
import { createTaskBlock } from "./tasks/create-task.block.ts";
import { taskClosedBlock } from "./tasks/task-closed.block.ts";
import { taskCreatedBlock } from "./tasks/task-created.block.ts";

export const BLOCKS = [
  taskCreatedBlock,
  taskClosedBlock,
  dailyBlock,
  eventCreatedBlock,
  eventChangedBlock,
  eventStartingBlock,
  conditionBlock,
  waitBlock,
  scriptBlock,
  createTaskBlock,
  changeDueDateBlock,
  notifyBlock,
  createEventBlock,
  moveEventBlock,
] as const;
