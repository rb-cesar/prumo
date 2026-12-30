import type { GitHubStatus } from "@prumo/shared/schemas/connection.schema";
import { useState } from "react";
import { useNotice } from "@/app/components/molecules/notice";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useGitHubConnectionQueries } from "@/queries/github.queries";

const VIEWS: Record<GitHubStatus, { text: string; asksToken: boolean }> = {
  disconnected: { text: "Não conectado.", asksToken: true },
  connected: { text: "Conectado.", asksToken: false },
  expired: { text: "O GitHub recusou a chave. Cole uma nova.", asksToken: true },
};

const REFUSED = "O GitHub não aceitou essa chave.";

export function useGitHubConnection() {
  const queries = useGitHubConnectionQueries();
  const { gitHubStatus, isWriting, connectGitHub, disconnectGitHub } = queries;
  const [token, setToken] = useState("");
  const notice = useNotice();

  function sayFailure(reason: string): void {
    const isRefused = reason === "github-token-refused" || reason === "github-token-required";
    notice.say(isRefused ? REFUSED : failureMapper.toText(reason as "api-unavailable"));
  }

  return {
    state: { token },
    view: {
      connection: gitHubStatus === null ? null : VIEWS[gitHubStatus],
      noticeText: notice.text,
      isWriting,
    },
    actions: {
      write: setToken,
      openKeys: queries.openKeyPage,
      async connect(): Promise<void> {
        const outcome = await connectGitHub(token.trim());
        // A chave não fica na tela depois de guardada.
        if (outcome.ok) setToken("");
        else sayFailure(outcome.reason);
      },
      async disconnect(): Promise<void> {
        const outcome = await disconnectGitHub();
        if (!outcome.ok) sayFailure(outcome.reason);
      },
    },
  };
}
