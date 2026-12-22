import { Field } from "@/app/components/molecules/field";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { useOpeningBalanceSheet } from "./use-opening-balance-sheet";

export function OpeningBalanceSheet({ onClose }: { onClose: () => void }) {
  const { view, actions } = useOpeningBalanceSheet({ onClose });

  return (
    <BottomSheet title="Saldo inicial" onClose={onClose}>
      <p className="muted">
        Quanto você tem na conta hoje? É o ponto de partida: daqui em diante o saldo acompanha o que
        você pagar e receber.
      </p>
      <Field label="Saldo hoje">
        <Field.Money value={view.amountText} onChange={actions.changeAmount} />
      </Field>
      <BottomSheet.Error text={view.errorText} />
      <BottomSheet.Submit label="Salvar" onClick={() => void actions.submit()} />
      <button className="btn btn-secondary btn-block" type="button" onClick={onClose}>
        Agora não
      </button>
    </BottomSheet>
  );
}
