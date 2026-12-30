import { useNotice } from "@/app/components/molecules/notice";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useConnectionQueries } from "@/queries/connection.queries";

export function useGoogleFilesConnection() {
  const { calendarStatus, allowsFiles, connectCalendar } = useConnectionQueries();
  const notice = useNotice();
  const isConnected = calendarStatus === "connected";

  function textOf(): string | null {
    if (calendarStatus === null || calendarStatus === "unavailable") return null;
    if (!isConnected) return "Conecte o Google no cartão da Agenda.";
    return allowsFiles
      ? "Liberado. O Prumo só vê os arquivos que ele mesmo criar."
      : "Falta liberar o acesso aos arquivos que o Prumo criar.";
  }

  return {
    view: { text: textOf(), canAllow: isConnected && !allowsFiles, noticeText: notice.text },
    actions: {
      async allow(): Promise<void> {
        const outcome = await connectCalendar();
        if (!outcome.ok) notice.say(failureMapper.toText(outcome.reason));
      },
    },
  };
}
