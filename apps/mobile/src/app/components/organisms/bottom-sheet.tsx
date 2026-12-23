import type { ReactNode } from "react";
import { useCloseOnBack } from "@/app/components/molecules/close-on-back";

type BottomSheetProps = {
  title: string;
  onClose: () => void;
  /** Um botão ao lado do título, como a lixeira. */
  action?: ReactNode;
  children: ReactNode;
};

/** Folha que sobe da base da tela, sobre um véu. Tocar no véu ou voltar fecha. */
function BottomSheetRoot({ title, onClose, action, children }: BottomSheetProps) {
  useCloseOnBack(onClose);
  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        className="sheet-backdrop cursor-default border-0"
        type="button"
        aria-label="Fechar"
        onClick={onClose}
      />
      <div className="sheet max-h-[92%] max-w-[480px] overflow-y-auto">
        <div className="sheet-handle" />
        {action === undefined ? (
          <h2 className="sheet-title">{title}</h2>
        ) : (
          <div className="row between">
            <h2 className="sheet-title">{title}</h2>
            {action}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/** O que impediu de salvar; nada aparece enquanto não há erro. */
function BottomSheetError({ text }: { text: string | null }) {
  return text === null ? null : (
    <p className="form-error" role="alert">
      {text}
    </p>
  );
}

function BottomSheetSubmit({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="btn btn-primary btn-block" type="button" onClick={onClick}>
      {label}
    </button>
  );
}

export const BottomSheet = Object.assign(BottomSheetRoot, {
  Error: BottomSheetError,
  Submit: BottomSheetSubmit,
});
