/* As peças pequenas de um formulário de plugin: a escolha do que fazer, o resto e o que sai. */

import { type ReactNode, useState } from "react";
import { DataChip } from "./data-chip";

/** O que foi escolhido, com um jeito de trocar. */
export function Operation({ title, onSwap }: { title: string; onSwap: () => void }) {
  return (
    <div className="row between">
      <strong className="small">{title}</strong>
      <button className="btn btn-secondary" type="button" onClick={onSwap}>
        Trocar ação
      </button>
    </div>
  );
}

/** O que não é obrigatório. Já vem aberto se algo dele está preenchido. */
export function More({ isFilled, children }: { isFilled: boolean; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(isFilled);
  return (
    <>
      <button
        className="more-toggle"
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        Mais opções {isOpen ? "▴" : "▾"}
      </button>
      {isOpen ? children : null}
    </>
  );
}

/** O que o Trigger entrega ao próximo Node. */
export function Outputs({ names }: { names: readonly string[] }) {
  return (
    <div className="field">
      <span className="field-label">Vai entregar ao próximo Node</span>
      <div className="chip-tray">
        {names.map((name) => (
          <DataChip key={name} name={name} />
        ))}
      </div>
    </div>
  );
}
