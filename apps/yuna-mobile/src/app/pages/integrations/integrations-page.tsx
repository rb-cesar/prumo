import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { Field } from "@/app/components/molecules/field";
import { Screen } from "@/app/components/molecules/screen";
import { useIntegrationsPage } from "./use-integrations-page";

const GOOGLE_TEXTS = {
  unavailable: "O servidor ainda não tem as credenciais do Google.",
  disconnected: "Não conectado.",
  connected: "Conectado.",
  expired: "O acesso venceu. Conecte de novo.",
};

const GITHUB_TEXTS = {
  disconnected: "Não conectado. Cole uma chave criada no GitHub, com acesso a Issues.",
  connected: "Conectado.",
  expired: "O GitHub recusou a chave. Cole outra.",
};

export function IntegrationsPage() {
  const { state, view, controls, actions } = useIntegrationsPage();
  const { google, gitHub } = view;

  return (
    <Screen>
      <Screen.Header title="Integrações" onBack={controls.goBack} />
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.errorText === null ? null : <Text variant="danger">{state.errorText}</Text>}
        {google === null ? null : (
          <Card>
            <Text variant="heading">Google</Text>
            <Text variant="muted">
              Agenda, Planilhas, Drive e Gmail. {GOOGLE_TEXTS[google.status]}
            </Text>
            {google.status === "connected" && !google.allowsFiles ? (
              <Text variant="muted">Falta liberar Planilhas e Drive: conecte de novo.</Text>
            ) : null}
            {google.status === "connected" && !google.allowsMail ? (
              <Text variant="muted">Falta liberar o Gmail: conecte de novo.</Text>
            ) : null}
            {google.status === "unavailable" ? null : (
              <Button label="Conectar ou liberar" onPress={() => void actions.connectGoogle()} />
            )}
            {google.status === "connected" ? (
              <Button
                variant="danger"
                label="Desconectar o Google"
                onPress={() => void actions.disconnectGoogle()}
              />
            ) : null}
          </Card>
        )}
        {gitHub === null ? null : (
          <Card>
            <Text variant="heading">GitHub</Text>
            <Text variant="muted">{GITHUB_TEXTS[gitHub]}</Text>
            {gitHub === "connected" ? (
              <Button
                variant="danger"
                label="Desconectar o GitHub"
                onPress={() => void actions.disconnectGitHub()}
              />
            ) : (
              <>
                <Field
                  label="Chave do GitHub"
                  value={state.token}
                  onChangeText={controls.changeToken}
                  secureTextEntry
                  autoCapitalize="none"
                />
                <Button label="Conectar" onPress={() => void actions.connectGitHub()} />
              </>
            )}
          </Card>
        )}
      </Screen.Body>
    </Screen>
  );
}
