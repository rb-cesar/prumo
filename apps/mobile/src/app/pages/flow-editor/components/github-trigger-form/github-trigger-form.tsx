import type { FlowNodeOf, GitHubEventType } from "trama-engine/editor";
import type { PhrasePart } from "@/app/shared/flow-block-phrase";
import { PluginForm } from "../plugin-form";
import { RepositorySelect } from "../repository-select";
import { TriggerPhrase } from "../trigger-phrase";

const EVENT_LABELS: ReadonlyArray<readonly [GitHubEventType, string]> = [
  ["issue-opened", "issue aberta"],
  ["issue-closed", "issue fechada"],
  ["pr-opened", "pull request aberto"],
  ["pr-merged", "pull request juntado"],
];

type GitHubTriggerFormProps = {
  node: FlowNodeOf<"github-trigger">;
  phrase: readonly PhrasePart[];
  outgoing: readonly string[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"github-trigger">) => void;
};

/** O Trigger do GitHub: o que acontece e em qual repositório. A frase se completa sozinha. */
export function GitHubTriggerForm(props: GitHubTriggerFormProps) {
  const { node, phrase, outgoing, isNew, onChange } = props;
  const { event, repository } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"github-trigger">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <PluginForm plugin="github" showsMissing={!isNew}>
      <TriggerPhrase phrase={phrase} />
      <PluginForm.Select
        label="Quando"
        value={event}
        isRequired
        options={EVENT_LABELS}
        onChange={(value) => change({ event: value as GitHubEventType | null })}
      />
      <RepositorySelect value={repository} onChange={(value) => change({ repository: value })} />
      <PluginForm.Outputs names={outgoing} />
    </PluginForm>
  );
}
