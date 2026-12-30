import { useState } from "react";
import { useNotice } from "@/app/components/molecules/notice";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useSpreadsheetQueries } from "@/queries/spreadsheet.queries";

type Spreadsheet = { id: string; name: string };

const HINTS = {
  disconnected: "Conecte o Google em Flow, aba Conexões.",
  "not-allowed": "Libere Planilhas e Drive em Flow, aba Conexões.",
  ready: "",
} as const;

export function useSpreadsheetSelect(
  value: Spreadsheet | null,
  onChange: (value: Spreadsheet | null) => void,
) {
  const { list, addSpreadsheet } = useSpreadsheetQueries();
  const notice = useNotice();
  const [newName, setNewName] = useState("");
  const listed = list?.spreadsheets ?? [];
  // A escolhida aparece mesmo que a lista não a traga.
  const isListed = value === null || listed.some(({ id }) => id === value.id);

  return {
    view: {
      options: isListed ? listed : [value, ...listed],
      hint: list === null ? "" : HINTS[list.access],
      canCreate: list?.access === "ready",
      newName,
      noticeText: notice.text,
    },
    actions: {
      pick(id: string): void {
        onChange(listed.find((spreadsheet) => spreadsheet.id === id) ?? null);
      },
      write: setNewName,
      async create(): Promise<void> {
        const outcome = await addSpreadsheet(newName.trim());
        if (!outcome.ok) {
          notice.say(failureMapper.toText(outcome.reason));
          return;
        }
        setNewName("");
        onChange(outcome.data);
      },
    },
  };
}
