import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { milestoneCardMapper } from "@/app/pages/milestones/milestone-card.mapper";
import { taskRowMapper } from "@/app/shared/task-row.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { useYunaQueries } from "@/queries/yuna.queries";
import { useAccessStore } from "@/stores/access.store";
import { type ChatEntry, chatPageMapper } from "./chat-page.mapper";

export function useChatPage() {
  const accessKey = useAccessStore((state) => state.accessKey) ?? "";
  const yuna = useYunaQueries(accessKey);
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const [text, setText] = useState("");
  // O que já estava guardado quando a tela abriu: isso não se anima de novo.
  const [stored] = useState(() => new Set(yuna.messages.map((message) => message.id)));
  const { say } = useLocalSearchParams<{ say?: string }>();

  // O pedido escrito na tela de tarefas chega pelo endereço e é enviado uma vez.
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (!say) {
      sent.current = null;
      return;
    }
    if (sent.current === say) return;
    sent.current = say;
    router.setParams({ say: "" });
    yuna.send(say);
  }, [say, yuna.send]);

  const send = (request: string) => {
    if (request.trim() === "" || yuna.isAnswering) return;
    setText("");
    yuna.send(request.trim());
  };

  return {
    state: { isAnswering: yuna.isAnswering, hasFailed: yuna.hasFailed },
    view: {
      text,
      entries: chatPageMapper.toEntries(yuna.messages, yuna.isAnswering),
      isNew: (entry: ChatEntry) => entry.kind === "bubble" && !stored.has(entry.messageId),
      /** `null` se a tarefa já não existe. */
      taskRow: (id: string) => {
        const task = tasks.detailOf(id);
        return task === null ? null : taskRowMapper.toView(task, tasks.today);
      },
      milestoneCard: (id: string) => {
        const milestone = milestones.detailOf(id);
        return milestone === null ? null : milestoneCardMapper.toView(milestone, milestones.today);
      },
      /** O nome do que vai ser apagado. */
      titleOf: (id: string) =>
        tasks.detailOf(id)?.title ?? milestones.detailOf(id)?.title ?? "Item",
    },
    controls: { change: setText },
    actions: {
      send,
      answerApproval: yuna.answerApproval,
    },
  };
}
