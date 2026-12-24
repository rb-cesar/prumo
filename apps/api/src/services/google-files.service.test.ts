import { describe, expect, it } from "vitest";
import {
  InMemoryGoogleConnectionRepository,
  NO_CONNECTION,
} from "../repositories/google-connection.repository.ts";
import { FakeGoogleCalendar } from "../tests/fake-google-calendar.ts";
import { FakeGoogleDrive } from "../tests/fake-google-drive.ts";
import { FixedClock, today } from "../tests/fixed-clock.ts";
import { CalendarConnectionService } from "./calendar-connection.service.ts";
import { GoogleFilesService } from "./google-files.service.ts";

async function connectedFiles() {
  const repository = new InMemoryGoogleConnectionRepository();
  await repository.save({ ...NO_CONNECTION, refreshToken: "acesso", syncToken: "lido" });
  const clock = new FixedClock(today);
  const connection = new CalendarConnectionService(repository, new FakeGoogleCalendar(), clock);
  const drive = new FakeGoogleDrive();
  return { files: new GoogleFilesService(connection, drive), drive, connection, repository };
}

describe("GoogleFilesService", () => {
  it("repetir o passo não cria outra planilha nem repete a linha", async () => {
    const { files, drive } = await connectedFiles();
    const created = { id: "passo-1", name: "Gastos", header: ["Nome", "Valor"] };
    await files.createSpreadsheet(created);
    await files.createSpreadsheet(created);
    const row = { id: "passo-2", spreadsheetId: "arquivo-1", cells: ["Tinta", 240.5] };
    await files.addRow(row);
    await files.addRow(row);

    expect(drive.files.size).toBe(1);
    expect(drive.files.get("arquivo-1")?.rows).toEqual([
      ["Nome", "Valor"],
      ["Tinta", 240.5],
    ]);
  });

  it("diz quando a planilha sumiu e quando falta a permissão", async () => {
    const { files, drive } = await connectedFiles();
    const row = { id: "passo", spreadsheetId: "sumiu", cells: ["x"] };
    expect(await files.addRow(row)).toBe("spreadsheet-not-found");

    drive.isAllowed = false;
    expect(await files.addRow(row)).toBe("not-allowed");
    expect(await files.listSpreadsheets()).toEqual({ access: "not-allowed", spreadsheets: [] });
  });

  it("liberar os arquivos não faz a Agenda começar do zero", async () => {
    const { connection, repository } = await connectedFiles();
    const url = new URL(await connection.startAuthorization("https://api.test/volta"));
    const state = url.searchParams.get("state") ?? "";

    expect(await connection.completeAuthorization("codigo", state, "https://api.test/volta")).toBe(
      true,
    );
    expect((await repository.find()).syncToken).toBe("lido");
  });
});
