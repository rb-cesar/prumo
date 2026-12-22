import { BottomSheet } from "@/app/components/molecules/bottom-sheet";
import { useOpeningBalanceSheet } from "./use-opening-balance-sheet";

export function OpeningBalanceSheet({ onClose }: { onClose: () => void }) {
  const { state, view, actions } = useOpeningBalanceSheet({ onClose });

  return (
    <BottomSheet onClose={onClose}>
      <BottomSheet.Title>Saldo inicial</BottomSheet.Title>
      <p className="muted">
        Quanto você tem na conta hoje? É o ponto de partida: daqui em diante o saldo acompanha o que
        você lançar.
      </p>
      <div className="field">
        <label className="field-label" htmlFor="opening-balance-amount">
          Saldo hoje
        </label>
        <input
          className="input numeric"
          id="opening-balance-amount"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={view.amountText}
          onChange={(event) => actions.changeAmount(event.target.value)}
        />
      </div>
      {view.errorText === null ? null : (
        <p className="form-error" role="alert">
          {view.errorText}
        </p>
      )}
      <button
        className="btn btn-primary btn-block"
        type="button"
        disabled={state.isWriting}
        onClick={actions.submit}
      >
        Salvar
      </button>
      <button className="btn btn-secondary btn-block" type="button" onClick={onClose}>
        Agora não
      </button>
    </BottomSheet>
  );
}
