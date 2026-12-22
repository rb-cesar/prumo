import type { ReactNode } from "react";
import { Icon, type IconName } from "@/app/components/atoms/icon";
import type { PhrasePart } from "@/app/shared/flow-block-phrase";
import type { FlowBlockFamily } from "@/controllers/flow.controller";

type BlockCardProps = {
  family: FlowBlockFamily;
  /** O que ele destaca agora: tocado, à espera de uma ligação, aceso pelo teste ou apagado por ele. */
  mark: "selected" | "target" | "lit" | "dimmed" | null;
  isLoose: boolean;
  label: string;
  children: ReactNode;
};

/**
 * O desenho de um bloco, de cima para baixo: `BlockCard.Family`, `BlockCard.Line` com o que entra,
 * `BlockCard.Body` com a frase e `BlockCard.Line` com o que sai.
 */
function BlockCardRoot({ family, mark, isLoose, label, children }: BlockCardProps) {
  return (
    <button
      className="block-card"
      type="button"
      aria-label={label}
      data-family={family}
      data-mark={mark ?? undefined}
      data-loose={isLoose}
    >
      {children}
    </button>
  );
}

function BlockCardFamily({ icon, label, note }: { icon: IconName; label: string; note: string }) {
  return (
    <span className="block-card-family">
      <Icon name={icon} size={13} />
      <span className="grow">{label}</span>
      <span className="block-card-note">{note}</span>
    </span>
  );
}

function BlockCardLine({ label, text }: { label: string; text: string }) {
  return (
    <span className="block-card-line">
      <strong>{label}</strong> <span>{text}</span>
    </span>
  );
}

type BodyProps = { icon: IconName; title: string; phrase: PhrasePart[]; asksApproval: boolean };

function BlockCardBody({ icon, title, phrase, asksApproval }: BodyProps) {
  return (
    <span className="block-card-body">
      <span className="block-card-title">
        <Icon name={icon} size={19} />
        {title}
      </span>
      <span className="block-card-phrase">
        {phrase.map((part, index) => (
          <span
            key={part.kind === "word" ? part.key : `text-${index}`}
            data-kind={part.kind}
            data-missing={part.isMissing}
          >
            {part.text}
          </span>
        ))}
      </span>
      {asksApproval ? <span className="block-card-approval">Antes, pede seu ok</span> : null}
    </span>
  );
}

export const BlockCard = Object.assign(BlockCardRoot, {
  Family: BlockCardFamily,
  Line: BlockCardLine,
  Body: BlockCardBody,
});
