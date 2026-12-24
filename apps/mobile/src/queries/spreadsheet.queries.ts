/* As planilhas que o Prumo criou na conta do Google da pessoa. */

import type {
  FilesRefusal,
  SheetRowsResponse,
  SpreadsheetsResponse,
} from "@prumo/shared/schemas/connection.schema";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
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

type SampleRows = SheetRowsResponse["rows"];

/** Fora do hook: assim o react-query devolve a mesma lista enquanto as linhas não mudam. */
const rowsOf = (results: ReadonlyArray<{ data?: SheetRowsResponse | undefined }>) =>
  results.map((result) => result.data?.rows);

/** As primeiras linhas de cada planilha pedida; fica de fora a que ainda não respondeu. */
export function useSheetSamples(
  spreadsheetIds: readonly string[],
): ReadonlyMap<string, SampleRows> {
  const rows = useQueries({
    queries: spreadsheetIds.map((spreadsheetId) => ({
      queryKey: ["spreadsheet-sample", spreadsheetId],
      queryFn: async (): Promise<SheetRowsResponse> => {
        const route = apiClient.connections.google.spreadsheets[":spreadsheetId"].rows;
        return (await route.$get({ param: { spreadsheetId } })).json();
      },
    })),
    combine: rowsOf,
  });
  const key = spreadsheetIds.join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a lista de ids é nova a cada vez; o texto dela não
  return useMemo(
    () =>
      new Map(
        spreadsheetIds.flatMap((id, index) => {
          const found = rows[index];
          return found === undefined ? [] : [[id, found] as const];
        }),
      ),
    [key, rows],
  );
}
