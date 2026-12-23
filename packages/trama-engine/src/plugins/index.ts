/*
 * Os plugins ligados, um bloco por linha. Para criar um bloco: um arquivo na pasta do plugin e uma
 * linha aqui. A ordem é a em que aparecem para escolher no editor.
 */

import { dailyBlock } from "./clock/daily.block.ts";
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
  conditionBlock,
  waitBlock,
  scriptBlock,
  createTaskBlock,
  changeDueDateBlock,
  notifyBlock,
] as const;
