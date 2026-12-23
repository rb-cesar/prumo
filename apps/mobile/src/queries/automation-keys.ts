/* As consultas que mudam quando os fluxos andam. Gravar uma tarefa também os faz andar. */

export const flowRunKeys = { all: ["flow-runs"] as const };
export const flowNoticeKeys = { all: ["flow-notices"] as const };

export const AUTOMATION_KEYS = [flowRunKeys.all, flowNoticeKeys.all] as const;
