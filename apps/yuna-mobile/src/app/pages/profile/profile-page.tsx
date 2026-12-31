import { Text } from "@/app/components/atoms/text";
import { Field } from "@/app/components/molecules/field";
import { Screen } from "@/app/components/molecules/screen";
import { GitHubCard } from "./components/github-card";
import { GoogleCard } from "./components/google-card";
import { RoutineCard } from "./components/routine-card";
import { useProfilePage } from "./use-profile-page";

export function ProfilePage() {
  const { state, view, controls, actions } = useProfilePage();

  return (
    <Screen>
      <Screen.Header title="Perfil" />
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.errorText === null ? null : <Text variant="danger">{state.errorText}</Text>}
        {state.status !== "ready" ? null : (
          <Field
            label="Seu nome"
            value={state.name}
            onChangeText={controls.changeName}
            onBlur={() => void actions.saveName()}
            returnKeyType="done"
          />
        )}
        {view.routine === null ? null : (
          <RoutineCard
            routine={view.routine}
            isRunning={state.isRunning}
            onChangeWindow={(window) => void actions.saveWindow(window)}
            onRunNow={() => void actions.runNow()}
          />
        )}
        <Text variant="muted">Conexões</Text>
        {view.google === null ? null : (
          <GoogleCard
            google={view.google}
            tried={state.tried}
            onConnect={(service) => void actions.connectGoogle(service)}
            onDisconnect={() => void actions.disconnectGoogle()}
          />
        )}
        {view.gitHub === null ? null : (
          <GitHubCard
            status={view.gitHub}
            token={state.token}
            onChangeToken={controls.changeToken}
            onConnect={() => void actions.connectGitHub()}
            onDisconnect={() => void actions.disconnectGitHub()}
          />
        )}
      </Screen.Body>
    </Screen>
  );
}
