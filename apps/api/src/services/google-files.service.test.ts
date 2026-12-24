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

  it("põe cada nome na coluna de mesmo título, uma vez só", async () => {
    const { files, drive } = await connectedFiles();
    await files.createSpreadsheet({ id: "a", name: "Gastos", header: ["Nome", "Valor"] });
    const rows = {
      id: "b",
      spreadsheetId: "arquivo-1",
      rows: [{ valor: 80, nome: "Luz" }, { nome: "Água" }],
    };
    await files.addRows(rows);
    await files.addRows(rows);

    expect(drive.files.get("arquivo-1")?.rows).toEqual([
      ["Nome", "Valor"],
      ["Luz", 80],
      ["Água", ""],
    ]);
    const unknown = { id: "c", spreadsheetId: "arquivo-1", rows: [{ Dia: "hoje" }] };
    expect(await files.addRows(unknown)).toEqual({ missingColumn: "Dia" });
  });

  it("numa planilha sem títulos, os nomes viram a primeira linha", async () => {
    const { files, drive } = await connectedFiles();
    await files.createSpreadsheet({ id: "a", name: "Vazia", header: [] });
    await files.addRows({ id: "b", spreadsheetId: "arquivo-1", rows: [{ Nome: "Luz" }] });

    expect(drive.files.get("arquivo-1")?.rows).toEqual([["Nome"], ["Luz"]]);
  });

  it("lê as linhas pelos títulos, com a data de volta e sem linha vazia", async () => {
    const { files } = await connectedFiles();
    await files.createSpreadsheet({ id: "a", name: "Gastos", header: ["Nome", "Dia", "Nome"] });
    expect(await files.sampleRows("arquivo-1")).toEqual({
      rows: [{ Nome: "", Dia: "", "Nome 2": "" }],
    });
    await files.addRow({ id: "b", spreadsheetId: "arquivo-1", cells: ["Luz", "23/12/2026", 1] });
    await files.addRow({ id: "c", spreadsheetId: "arquivo-1", cells: ["", "", ""] });

    expect(await files.readRows("arquivo-1")).toEqual({
      rows: [{ Nome: "Luz", Dia: "2026-12-23", "Nome 2": 1 }],
    });
    expect(await files.readRows("sumiu")).toBe("spreadsheet-not-found");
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
