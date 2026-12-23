/*
 * Os plugins ligados, um bloco por linha. Para criar um bloco: um arquivo na pasta do plugin e uma
 * linha aqui. A ordem é a em que aparecem para escolher no editor.
 */

import { commonNode } from "../node/node.ts";
import { calendarAction } from "./external/google-calendar/calendar.action.ts";
import { calendarTrigger } from "./external/google-calendar/calendar.trigger.ts";
import { createTaskBlock } from "./internal/milestone/create-task.block.ts";
import { taskClosedBlock } from "./internal/milestone/task-closed.block.ts";
import { taskCreatedBlock } from "./internal/milestone/task-created.block.ts";
import { notifyBlock } from "./internal/notice/notify.block.ts";
import { dailyBlock } from "./internal/schedule/daily.block.ts";
import { taskAction } from "./internal/task/task.action.ts";
import { taskTrigger } from "./internal/task/task.trigger.ts";

export const BLOCKS = [
  taskCreatedBlock,
  taskClosedBlock,
  taskTrigger,
  dailyBlock,
  calendarTrigger,
  commonNode,
  createTaskBlock,
  taskAction,
  calendarAction,
  notifyBlock,
] as const;
