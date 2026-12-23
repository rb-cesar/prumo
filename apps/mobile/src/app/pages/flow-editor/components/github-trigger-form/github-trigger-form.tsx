import type { FlowNodeOf, GitHubEventType } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import type { PhrasePart } from "@/app/shared/flow-block-phrase";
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
  onChange: (node: FlowNodeOf<"github-trigger">) => void;
};

/** O Trigger do GitHub: o que acontece e em qual repositório. A frase se completa sozinha. */
export function GitHubTriggerForm({ node, phrase, onChange }: GitHubTriggerFormProps) {
  const { event, repository } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"github-trigger">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <>
      <TriggerPhrase phrase={phrase} />
      <Field label="Quando">
        <Field.Select
          value={event ?? ""}
          onChange={(value) => change({ event: (value || null) as GitHubEventType | null })}
        >
          <option value="">Escolher…</option>
          {EVENT_LABELS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Field.Select>
      </Field>
      <RepositorySelect value={repository} onChange={(value) => change({ repository: value })} />
      <p className="small muted">Sai: título, número, autor, link.</p>
    </>
  );
}
