import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Field } from "@/app/components/molecules/field";
import { Screen } from "@/app/components/molecules/screen";
import { useAccessPage } from "./use-access-page";

/** Onde a pessoa cola a chave de acesso, uma vez por aparelho. */
export function AccessPage() {
  const { state, view, actions } = useAccessPage();

  return (
    <Screen>
      <Screen.Header title="Yuna" subtitle="Primeiro acesso" />
      <Screen.Body>
        <Field
          label="Chave de acesso"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="prumo_…"
          value={view.keyText}
          onChangeText={actions.changeKey}
          onSubmitEditing={() => void actions.enter()}
        />
        <Text variant="muted">
          Cole a chave criada no computador para este aparelho. Só é preciso uma vez.
        </Text>
        {view.errorText === null ? null : <Text variant="danger">{view.errorText}</Text>}
        <Button
          label={state.isChecking ? "Conferindo…" : "Entrar"}
          disabled={state.isChecking}
          onPress={() => void actions.enter()}
        />
      </Screen.Body>
    </Screen>
  );
}
