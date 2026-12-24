/* As planilhas que o Prumo criou na conta do Google da pessoa. */

import type { FilesRefusal, SpreadsheetsResponse } from "@prumo/shared/schemas/connection.schema";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import { apiClient } from "../infra/api-client";

const spreadsheetKey = ["spreadsheet-list"] as const;

type Spreadsheet = { id: string; name: string };

export function useSpreadsheetQueries() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: spreadsheetKey,
    queryFn: async () => (await apiClient.connections.google.spreadsheets.$get()).json(),
    staleTime: 0,
  });
  const list: SpreadsheetsResponse | null = query.data ?? null;

  return {
    list,
    addSpreadsheet: (name: string) =>
      handleError<Spreadsheet, FilesRefusal | "api-unavailable" | "invalid-access-key">(
        async () => {
          const response = await apiClient.connections.google.spreadsheets.$post({
            json: { name },
          });
          const created = (await response.json()) as Spreadsheet;
          await client.invalidateQueries({ queryKey: spreadsheetKey });
          return created;
        },
      ),
  };
}
