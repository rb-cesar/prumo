import { useState } from "react";
import type { DataDto } from "../../../shared/phrases.ts";
import { Button } from "../atoms/button.tsx";

const SAMPLE = 10;

type VariantsPanelProps = {
  data: DataDto;
  onByCode: () => void;
  onRewrite: () => void;
  onReview: (discard: string[], approveRest: boolean) => void;
};

export function VariantsPanel({ data, onByCode, onRewrite, onReview }: VariantsPanelProps) {
  const { phrases, variants, rewrite } = data;
  const [wrong, setWrong] = useState<string[]>([]);
  const training = phrases.filter((phrase) => phrase.use === "treino").length;
  const approved = variants.filter((variant) => variant.status === "aprovada").length;
  const pending = variants.filter((variant) => variant.status === "por-revisar");
  const sample = pending.slice(0, SAMPLE);
  const finish = (approveRest: boolean) => {
    onReview(wrong, approveRest);
    setWrong([]);
  };
  return (
    <>
      <p className="small muted">
        {training} frases de treino, {approved} variantes prontas.
      </p>
      <div className="stack">
        <p className="small muted">
          <strong>Por código:</strong> troca valores, horas, dias e nomes, e a resposta muda junto.
        </p>
        <div className="actions">
          <Button variant="primary" disabled={training === 0} onClick={onByCode}>
            Gerar por código
          </Button>
        </div>
        <p className="small muted">
          <strong>Pela IA do seu PC</strong> (Ollama): reescreve com outras palavras. Ela erra, por
          isso você confere uma amostra. Vale para frases com um item só.
        </p>
        <div className="actions">
          <Button
            variant="secondary"
            disabled={training === 0 || rewrite.running}
            onClick={onRewrite}
          >
            {rewrite.running
              ? `Reescrevendo ${rewrite.done} de ${rewrite.total}`
              : "Reescrever com a IA"}
          </Button>
        </div>
        {rewrite.rejected > 0 ? (
          <p className="tiny">{rewrite.rejected} recusadas por mudarem o sentido ou repetirem.</p>
        ) : null}
        {rewrite.error ? (
          <p className="chip" data-tone="neg">
            {rewrite.error}
          </p>
        ) : null}
      </div>
      {sample.length > 0 ? (
        <div className="stack">
          <h3 className="section-title">
            Conferir amostra <span className="count">{pending.length}</span>
          </h3>
          <p className="small muted">Toque nas que mudaram o sentido.</p>
          {sample.map((variant) => (
            <button
              key={variant.id}
              type="button"
              className="sample"
              aria-pressed={wrong.includes(variant.id)}
              onClick={() =>
                setWrong(
                  wrong.includes(variant.id)
                    ? wrong.filter((id) => id !== variant.id)
                    : [...wrong, variant.id],
                )
              }
            >
              {variant.frase}
              <span className="tiny">
                de: {phrases.find((phrase) => phrase.id === variant.phraseId)?.frase}
              </span>
            </button>
          ))}
          <div className="actions">
            <Button variant="primary" onClick={() => finish(true)}>
              {`Aprovar as ${pending.length - wrong.length} restantes`}
            </Button>
            {wrong.length > 0 ? (
              <Button variant="secondary" onClick={() => finish(false)}>
                Só descartar as marcadas
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
