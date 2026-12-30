import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { ProfileShortcut } from "@/app/components/molecules/profile-shortcut";
import { TaskList } from "@/app/components/organisms/task-list";
import type { ChatEntry } from "@/app/pages/chat/chat-page.mapper";
import { MilestoneCard } from "@/app/pages/milestones/milestone-card";
import type { MilestoneCardView } from "@/app/pages/milestones/milestone-card.mapper";
import type { TaskRowView } from "@/app/shared/task-row.mapper";
import { ApprovalCard } from "./approval-card";
import { ChatBubble } from "./chat-bubble";
import { PlanCard } from "./plan-card";
import { ReplyText } from "./reply-text";
import { StepList } from "./step-list";
import { TypingDots } from "./typing-dots";
import { UndoButton } from "./undo-button";

type Props = {
  entry: ChatEntry;
  /** Chegou agora, e não da conversa guardada: o texto dela surge aos poucos. */
  isNew: boolean;
  taskRow: (id: string) => TaskRowView | null;
  milestoneCard: (id: string) => MilestoneCardView | null;
  titleOf: (id: string) => string;
  onApproval: (approvalId: string, approved: boolean) => void;
};

/** O que vem dela e não é balão começa onde o balão começa, depois da marca. */
function Indented({ children }: { children: React.ReactNode }) {
  return <View className="gap-1.5 pl-10">{children}</View>;
}

export function ChatEntryView({ entry, isNew, taskRow, milestoneCard, ...handlers }: Props) {
  switch (entry.kind) {
    case "bubble":
      return entry.mine ? (
        <ChatBubble.Mine>
          <Text>{entry.text}</Text>
        </ChatBubble.Mine>
      ) : (
        <ChatBubble.Yuna>
          <ReplyText text={entry.text} isNew={isNew} />
        </ChatBubble.Yuna>
      );
    case "typing":
      return (
        <ChatBubble.Yuna>
          <TypingDots />
        </ChatBubble.Yuna>
      );
    case "steps":
      return <StepList steps={entry.steps} />;
    case "tasks":
      return (
        <Indented>
          <TaskList rows={entry.ids.flatMap((id) => taskRow(id) ?? [])} />
          {entry.summary === null ? null : <Text variant="muted">{entry.summary}</Text>}
        </Indented>
      );
    case "milestones":
      return (
        <Indented>
          {entry.ids.flatMap((id) => {
            const card = milestoneCard(id);
            return card === null ? [] : [<MilestoneCard key={id} card={card} />];
          })}
        </Indented>
      );
    case "plan":
      return (
        <Indented>
          <PlanCard entry={entry} />
        </Indented>
      );
    case "approval":
      return (
        <Indented>
          <ApprovalCard
            question={entry.question}
            title={entry.title ?? handlers.titleOf(entry.targetId)}
            onAnswer={(approved) => handlers.onApproval(entry.approvalId, approved)}
          />
        </Indented>
      );
    case "note":
      return (
        <Indented>
          <Text variant="muted">{entry.text}</Text>
        </Indented>
      );
    case "profile-shortcut":
      return (
        <Indented>
          <ProfileShortcut />
        </Indented>
      );
    case "undo":
      return (
        <Indented>
          <UndoButton steps={entry.steps} />
        </Indented>
      );
  }
}
