import { describe, expect, it } from "vitest";
import { SERVICE_SCOPES } from "../infra/google/google-auth.ts";
import {
  InMemoryGoogleConnectionRepository,
  NO_CONNECTION,
} from "../repositories/google-connection.repository.ts";
import { FakeGoogleCalendar } from "../tests/fake-google-calendar.ts";
import { FixedClock } from "../tests/fixed-clock.ts";
import { CalendarConnectionService } from "./calendar-connection.service.ts";
import { GoogleAccessService } from "./google-access.service.ts";

describe("GoogleAccessService", () => {
  it("diz a situação de cada serviço: pronto, sem permissão e recusado", async () => {
    const repository = new InMemoryGoogleConnectionRepository();
    await repository.save({ ...NO_CONNECTION, refreshToken: "acesso" });
    const google = new FakeGoogleCalendar();
    google.granted = [...SERVICE_SCOPES.calendar, ...SERVICE_SCOPES.mail];
    const connection = new CalendarConnectionService(repository, google, new FixedClock());
    const access = new GoogleAccessService(connection, {
      calendar: async () => [],
      files: async () => [],
      mail: async () => {
        throw new Error("API desligada");
      },
    });

    expect(await access.read()).toEqual({
      status: "connected",
      services: { calendar: "ready", files: "missing", mail: "refused" },
    });
  });
});
