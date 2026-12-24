import type { FlowDiagram, FlowNode, InspectedBlock } from "trama-engine/editor";
import type { FlowBlockView } from "@/app/shared/flow-block.mapper";
import type { PhraseContext } from "@/app/shared/flow-block-phrase";
import { CalendarActionForm } from "../calendar-action-form";
import { CalendarTriggerForm } from "../calendar-trigger-form";
import { ConditionForm } from "../condition-form";
import { DriveActionForm } from "../drive-action-form";
import { FilterForm } from "../filter-form";
import { GitHubActionForm } from "../github-action-form";
import { GitHubTriggerForm } from "../github-trigger-form";
import { MapForm } from "../map-form";
import { MilestoneActionForm } from "../milestone-action-form";
import { MilestoneTriggerForm } from "../milestone-trigger-form";
import { NodeForm } from "../node-form";
import { NoticeActionForm } from "../notice-action-form";
import { arrivingLists } from "../plugin-form/list-select";
import { SheetsActionForm } from "../sheets-action-form";
import { SheetsTriggerForm } from "../sheets-trigger-form";
import { TaskActionForm } from "../task-action-form";
import { TaskTriggerForm } from "../task-trigger-form";
import { PhraseEditor } from "./phrase-editor";

export type BlockFormProps = {
  block: InspectedBlock;
  view: FlowBlockView;
  /** O fluxo com este bloco como está na folha. */
  diagram: FlowDiagram;
  /** As tarefas e os milestones que dá para escolher. */
  context: PhraseContext;
  /** Ainda não entrou no fluxo. */
  isNew: boolean;
  onChange: (node: FlowNode) => void;
  onPendingChange: (isPending: boolean) => void;
};

/** O formulário do plugin deste bloco. */
export function BlockForm(props: BlockFormProps) {
  const { block, view, diagram, context, isNew, onChange } = props;
  const { node, incoming } = block;
  const { tasks, milestones } = context;
  switch (node.type) {
    case "node":
      return (
        <NodeForm
          node={node}
          diagram={diagram}
          isIncomplete={block.isIncomplete}
          isNew={isNew}
          onChange={onChange}
          onPendingChange={props.onPendingChange}
        />
      );
    case "condition":
      return <ConditionForm node={node} incoming={incoming} isNew={isNew} onChange={onChange} />;
    case "filter":
      return (
        <FilterForm
          node={node}
          diagram={diagram}
          incoming={incoming}
          isNew={isNew}
          onChange={onChange}
        />
      );
    case "map":
      return (
        <MapForm
          node={node}
          diagram={diagram}
          incoming={incoming}
          isNew={isNew}
          onChange={onChange}
        />
      );
    case "manual-trigger":
      return (
        <p className="small muted">Começa quando você tocar em Rodar. Sai: a data e a hora.</p>
      );
    case "sheets-trigger":
      return <SheetsTriggerForm node={node} phrase={view.phrase} onChange={onChange} />;
    case "milestone-trigger":
      return (
        <MilestoneTriggerForm
          node={node}
          phrase={view.phrase}
          milestones={milestones}
          onChange={onChange}
        />
      );
    case "milestone-action":
      return (
        <MilestoneActionForm
          node={node}
          milestones={milestones}
          incoming={incoming}
          onChange={onChange}
        />
      );
    case "task-trigger":
      return (
        <TaskTriggerForm
          node={node}
          phrase={view.phrase}
          tasks={tasks}
          outgoing={block.outgoing}
          isNew={isNew}
          onChange={onChange}
        />
      );
    case "task-action":
      return (
        <TaskActionForm
          node={node}
          tasks={tasks}
          milestones={milestones}
          incoming={incoming}
          lists={arrivingLists(diagram, node.id)}
          isNew={isNew}
          onChange={onChange}
        />
      );
    case "notice-action":
      return <NoticeActionForm node={node} incoming={incoming} onChange={onChange} />;
    case "calendar-trigger":
      return <CalendarTriggerForm node={node} phrase={view.phrase} onChange={onChange} />;
    case "calendar-action":
      return <CalendarActionForm node={node} incoming={incoming} onChange={onChange} />;
    case "github-trigger":
      return (
        <GitHubTriggerForm
          node={node}
          phrase={view.phrase}
          outgoing={block.outgoing}
          isNew={isNew}
          onChange={onChange}
        />
      );
    case "github-action":
      return (
        <GitHubActionForm
          node={node}
          incoming={incoming}
          lists={arrivingLists(diagram, node.id)}
          isNew={isNew}
          onChange={onChange}
        />
      );
    case "sheets-action":
      return <SheetsActionForm node={node} incoming={incoming} isNew={isNew} onChange={onChange} />;
    case "drive-action":
      return <DriveActionForm node={node} incoming={incoming} isNew={isNew} onChange={onChange} />;
    case "schedule-trigger":
      return (
        <>
          <PhraseEditor phrase={view.phrase} onChange={onChange} />
          <p className="small muted">Sai: a data e a hora.</p>
        </>
      );
  }
}
