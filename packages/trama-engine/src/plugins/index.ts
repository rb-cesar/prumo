/*
 * Os plugins ligados, um bloco por linha. Para criar um bloco: um arquivo na pasta do plugin e uma
 * linha aqui. A ordem é a em que aparecem para escolher no editor.
 */

import { conditionNode } from "../node/condition.ts";
import { filterNode } from "../node/filter.ts";
import { mapNode } from "../node/map.ts";
import { commonNode } from "../node/node.ts";
import { gitHubAction } from "./external/github/github.action.ts";
import { gitHubTrigger } from "./external/github/github.trigger.ts";
import { gmailAction } from "./external/gmail/gmail.action.ts";
import { gmailTrigger } from "./external/gmail/gmail.trigger.ts";
import { calendarAction } from "./external/google-calendar/calendar.action.ts";
import { calendarTrigger } from "./external/google-calendar/calendar.trigger.ts";
import { driveAction } from "./external/google-drive/drive.action.ts";
import { sheetsAction } from "./external/google-sheets/sheets.action.ts";
import { sheetsTrigger } from "./external/google-sheets/sheets.trigger.ts";
import { manualTrigger } from "./internal/manual/manual.trigger.ts";
import { milestoneAction } from "./internal/milestone/milestone.action.ts";
import { milestoneTrigger } from "./internal/milestone/milestone.trigger.ts";
import { noticeAction } from "./internal/notice/notice.action.ts";
import { scheduleTrigger } from "./internal/schedule/schedule.trigger.ts";
import { taskAction } from "./internal/task/task.action.ts";
import { taskTrigger } from "./internal/task/task.trigger.ts";

export const BLOCKS = [
  manualTrigger,
  milestoneTrigger,
  taskTrigger,
  scheduleTrigger,
  calendarTrigger,
  gitHubTrigger,
  gmailTrigger,
  sheetsTrigger,
  conditionNode,
  filterNode,
  mapNode,
  commonNode,
  milestoneAction,
  taskAction,
  calendarAction,
  sheetsAction,
  driveAction,
  gitHubAction,
  gmailAction,
  noticeAction,
] as const;
