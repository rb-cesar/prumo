import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { postNotices } from "@/queries/notice.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { timeNoticesOf } from "./time-notices";

/** Com o app aberto, põe na conversa a tarefa cuja hora chegou. Um relógio só, até a próxima. */
export function useTimeNotices() {
  const { all: tasks } = useTaskQueries();
  const [wakes, setWakes] = useState(0);
  const sent = useRef(new Set<string>());

  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") setWakes((count) => count + 1);
    });
    return () => listener.remove();
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `wakes` pede para olhar o relógio de novo.
  useEffect(() => {
    const { items, nextInMs } = timeNoticesOf(tasks, new Date());
    const fresh = items.filter(({ key }) => !sent.current.has(key));
    if (fresh.length > 0) {
      for (const { key } of fresh) sent.current.add(key);
      void postNotices(fresh).then((ok) => {
        // Sem rede: tenta na próxima vez que olhar o relógio, não em seguida.
        if (!ok) for (const { key } of fresh) sent.current.delete(key);
      });
    }
    if (nextInMs === null) return;
    const timer = setTimeout(() => setWakes((count) => count + 1), nextInMs);
    return () => clearTimeout(timer);
  }, [tasks, wakes]);
}
