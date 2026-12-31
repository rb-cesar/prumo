import type { GoogleService } from "@prumo/shared/schemas/connection.schema";
import type { RoutineWindow } from "@prumo/shared/schemas/routine.schema";
import { useEffect, useState } from "react";
import { AppState, Linking } from "react-native";
import { failureMapper } from "@/app/shared/failure.mapper";
import { joinedStatus } from "@/app/shared/screen-status";
import { useReloadQueries } from "@/queries/_queries.base";
import { useConnectionQueries } from "@/queries/connection.queries";
import { useProfileQueries } from "@/queries/profile.queries";
import { useRoutineQueries } from "@/queries/routine.queries";

export function useProfilePage() {
  const profile = useProfileQueries();
  const connections = useConnectionQueries();
  const routine = useRoutineQueries();
  const reload = useReloadQueries();
  /** `null` enquanto a pessoa não mexeu no campo. */
  const [name, setName] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  /** O último serviço que se tentou conectar: se continuar faltando, a linha dele avisa. */
  const [tried, setTried] = useState<GoogleService | null>(null);

  // A pessoa libera o Google no navegador; ao voltar, pergunta de novo.
  useEffect(() => {
    const listener = AppState.addEventListener("change", (next) => {
      if (next === "active") reload();
    });
    return () => listener.remove();
  }, [reload]);

  const report = (outcome: { ok: boolean; reason?: string }) =>
    setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason ?? ""));

  return {
    state: {
      status: joinedStatus(
        joinedStatus(profile.status, routine.status),
        joinedStatus(connections.googleStatus, connections.gitHubStatus),
      ),
      errorText,
      name: name ?? profile.profile?.name ?? "",
      token,
      tried,
      isRunning: routine.isRunning,
    },
    view: { google: connections.google, gitHub: connections.gitHub, routine: routine.routine },
    controls: { changeName: setName, changeToken: setToken, reload: () => void reload() },
    actions: {
      /** Ao sair do campo: não há botão de salvar. */
      async saveName(): Promise<void> {
        if (name === null || name.trim() === (profile.profile?.name ?? "")) return;
        report(await profile.save({ name: name.trim() }));
      },
      saveWindow: async (window: RoutineWindow) => report(await routine.saveWindow(window)),
      runNow: async () => report(await routine.runNow()),
      async connectGoogle(service: GoogleService): Promise<void> {
        setTried(service);
        const outcome = await connections.startGoogle(service);
        report(outcome);
        if (outcome.ok && outcome.url) await Linking.openURL(outcome.url);
      },
      async connectGitHub(): Promise<void> {
        const outcome = await connections.connectGitHub(token.trim());
        report(outcome);
        if (outcome.ok) setToken("");
      },
      disconnectGoogle: async () => report(await connections.disconnectGoogle()),
      disconnectGitHub: async () => report(await connections.disconnectGitHub()),
    },
  };
}
