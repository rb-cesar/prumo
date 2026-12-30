/* A conversa ao vivo com a Yuna. */

import { useAgentChat } from "@cloudflare/ai-chat/react";
import { useQueryClient } from "@tanstack/react-query";
import { useAgent } from "agents/react";
import type { UIMessage } from "ai";
import { useEffect, useMemo } from "react";
import { yunaConnectionOf } from "../infra/yuna-client";
import { milestoneKeys } from "./milestone.queries";
import { taskKeys } from "./task.queries";

export function useYunaQueries(accessKey: string) {
  const queryClient = useQueryClient();
  const connection = useMemo(() => yunaConnectionOf(accessKey), [accessKey]);
  const agent = useAgent(connection.agent);
  const chat = useAgentChat({ agent, headers: connection.headers });

  // Cada resposta de tool pode ter mudado tarefas ou milestones: as listas são lidas de novo.
  const answered = chat.messages
    .flatMap((message) => message.parts)
    .filter((part) => "state" in part && part.state === "output-available").length;
  useEffect(() => {
    if (answered === 0) return;
    void queryClient.invalidateQueries({ queryKey: taskKeys.all });
    void queryClient.invalidateQueries({ queryKey: milestoneKeys.all });
  }, [answered, queryClient]);

  return {
    messages: chat.messages as UIMessage[],
    isAnswering: chat.status === "submitted" || chat.status === "streaming" || chat.isStreaming,
    hasFailed: chat.status === "error",
    send: (text: string) => void chat.sendMessage({ text }),
    /** O ok, ou não, para apagar. */
    answerApproval: (approvalId: string, approved: boolean) =>
      void chat.addToolApprovalResponse({ id: approvalId, approved }),
  };
}
