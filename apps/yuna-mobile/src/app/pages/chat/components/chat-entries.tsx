import { memo } from "react";
import { View } from "react-native";
import { Appear } from "@/app/components/atoms/appear";
import type { ChatEntry } from "@/app/pages/chat/chat-page.mapper";
import { ChatEntryView } from "./chat-entry";
import { useChatItems } from "./use-chat-items";

type Props = {
  entries: ChatEntry[];
  /** Sem ela, nada se anima como recém-chegado. */
  isNew?: (entry: ChatEntry) => boolean;
  /** Sem ela, a conversa é só para ler: nenhum toque muda nada, e a tela ainda rola. */
  onApproval?: (approvalId: string, approved: boolean) => void;
};

/**
 * A conversa em si, igual no dia atual e nos anteriores. Só é redesenhada quando ela muda: trocar de
 * tela ou digitar não refaz as mensagens, o que pesaria no meio do movimento.
 */
export const ChatEntries = memo(function ChatEntries({ entries, isNew, onApproval }: Props) {
  const items = useChatItems();
  const isReadOnly = onApproval === undefined;

  return entries.map((entry) => (
    <Appear key={entry.key}>
      <View pointerEvents={isReadOnly ? "none" : "auto"}>
        <ChatEntryView
          entry={entry}
          isNew={isNew?.(entry) ?? false}
          onApproval={onApproval ?? (() => undefined)}
          {...items}
        />
      </View>
    </Appear>
  ));
});
