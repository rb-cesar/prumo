import type { RunKind, Score } from "../../../shared/run.ts";
import { scoreText } from "../../run-texts.ts";
import { Button } from "../atoms/button.tsx";
import { Section } from "../molecules/section.tsx";

type RunLauncherProps = {
  disabled: boolean;
  currentModelScore: Score | null;
  problems: string[];
  onStart: (kind: RunKind) => void;
};

export function RunLauncher({ disabled, currentModelScore, problems, onStart }: RunLauncherProps) {
  return (
    <Section>
      <Section.Title title="Novo run" />
      <Section.Card>
        {currentModelScore ? (
          <p>
            Modelo atual na prova: <strong>{scoreText(currentModelScore)}</strong>
          </p>
        ) : null}
        <p className="small muted">
          O ensaio roda 10 passos só para ver se cabe na placa. O treino completo ensina o modelo (2
          leituras de todas as frases, chamadas épocas) e depois dá a prova. Ocupa a placa por
          horas: o último levou 13h19. O modelo em uso não é trocado.
        </p>
        {problems.map((problem) => (
          <p key={problem} className="chip" data-tone="near">
            {problem}
          </p>
        ))}
        <div className="actions">
          <Button variant="secondary" disabled={disabled} onClick={() => onStart("ensaio")}>
            Ensaio
          </Button>
          <Button variant="primary" disabled={disabled} onClick={() => onStart("treino")}>
            Treino completo
          </Button>
        </div>
      </Section.Card>
    </Section>
  );
}
