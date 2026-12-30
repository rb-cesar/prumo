import { router } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, Linking } from "react-native";
import { failureMapper } from "@/app/shared/failure.mapper";
import { joinedStatus } from "@/app/shared/screen-status";
import { useReloadQueries } from "@/queries/_queries.base";
import { useConnectionQueries } from "@/queries/connection.queries";

export function useIntegrationsPage() {
  const connections = useConnectionQueries();
  const reload = useReloadQueries();
  const [token, setToken] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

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
      status: joinedStatus(connections.googleStatus, connections.gitHubStatus),
      errorText,
      token,
    },
    view: { google: connections.google, gitHub: connections.gitHub },
    controls: {
      changeToken: setToken,
      reload: connections.reload,
      goBack: () => (router.canGoBack() ? router.back() : router.replace("/automations")),
    },
    actions: {
      async connectGoogle(): Promise<void> {
        const outcome = await connections.startGoogle();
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
