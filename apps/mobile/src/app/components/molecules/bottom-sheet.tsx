import { createContext, type ReactNode, useContext, useId } from "react";

/** O id do título, que dá nome à folha para o leitor de tela. */
const SheetTitleIdContext = createContext<string | undefined>(undefined);

type BottomSheetProps = { onClose: () => void; children: ReactNode };

function BottomSheetRoot({ onClose, children }: BottomSheetProps) {
  const titleId = useId();
  return (
    <SheetTitleIdContext value={titleId}>
      <div
        className="fixed inset-0 z-30 flex items-end justify-center"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <button
          className="sheet-backdrop cursor-default border-0"
          type="button"
          aria-label="Fechar"
          onClick={onClose}
        />
        <div className="sheet max-h-[92%] max-w-[480px] overflow-y-auto">
          <div className="sheet-handle" />
          {children}
        </div>
      </div>
    </SheetTitleIdContext>
  );
}

function BottomSheetTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="sheet-title" id={useContext(SheetTitleIdContext)}>
      {children}
    </h2>
  );
}

/** Folha que sobe da base da tela, sobre um véu. Tocar no véu fecha. */
export const BottomSheet = Object.assign(BottomSheetRoot, { Title: BottomSheetTitle });
