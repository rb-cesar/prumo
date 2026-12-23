/*
 * Os plugins ligados, um bloco por linha. Para criar um bloco: um arquivo na pasta do plugin e uma
 * linha aqui. A ordem é a em que aparecem para escolher no editor.
 */

import { commonNode } from "../node/node.ts";
import { calendarAction } from "./external/google-calendar/calendar.action.ts";
import { calendarTrigger } from "./external/google-calendar/calendar.trigger.ts";
import { milestoneAction } from "./internal/milestone/milestone.action.ts";
import { milestoneTrigger } from "./internal/milestone/milestone.trigger.ts";
import { noticeAction } from "./internal/notice/notice.action.ts";
import { scheduleTrigger } from "./internal/schedule/schedule.trigger.ts";
import { taskAction } from "./internal/task/task.action.ts";
import { taskTrigger } from "./internal/task/task.trigger.ts";

export const BLOCKS = [
  milestoneTrigger,
  taskTrigger,
  scheduleTrigger,
  calendarTrigger,
  commonNode,
  milestoneAction,
  taskAction,
  calendarAction,
  noticeAction,
] as const;
