import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { TaskList } from "@/app/components/organisms/task-list";
import type { ChatEntry } from "@/app/pages/chat/chat-page.mapper";
import { MilestoneCard } from "@/app/pages/milestones/milestone-card";
import type { MilestoneCardView } from "@/app/pages/milestones/milestone-card.mapper";
import type { TaskRowView } from "@/app/shared/task-row.mapper";
import { ApprovalCard } from "./approval-card";
import { ChatBubble } from "./chat-bubble";
import { UndoButton } from "./undo-button";

type Props = {
  entry: ChatEntry;
  taskRow: (id: string) => TaskRowView | null;
  milestoneCard: (id: string) => MilestoneCardView | null;
  titleOf: (id: string) => string;
  onApproval: (approvalId: string, approved: boolean) => void;
};

export function ChatEntryView({ entry, taskRow, milestoneCard, titleOf, onApproval }: Props) {
  switch (entry.kind) {
    case "bubble":
      return <ChatBubble mine={entry.mine} text={entry.text} />;
    case "tasks":
      return (
        <View className="gap-2">
          <TaskList rows={entry.ids.flatMap((id) => taskRow(id) ?? [])} />
          {entry.summary === null ? null : <Text variant="muted">{entry.summary}</Text>}
        </View>
      );
    case "milestones":
      return (
        <View className="gap-2">
          {entry.ids.flatMap((id) => {
            const card = milestoneCard(id);
            return card === null ? [] : [<MilestoneCard key={id} card={card} />];
          })}
        </View>
      );
    case "approval":
      return (
        <ApprovalCard
          question={entry.question}
          title={titleOf(entry.targetId)}
          onAnswer={(approved) => onApproval(entry.approvalId, approved)}
        />
      );
    case "note":
      return <Text variant="muted">{entry.text}</Text>;
    case "undo":
      return <UndoButton steps={entry.steps} />;
  }
}
