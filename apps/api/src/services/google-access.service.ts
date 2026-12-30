import type {
  GoogleConnectionResponse,
  GoogleService,
  GoogleServiceState,
} from "@prumo/shared/schemas/connection.schema";
import { SERVICE_SCOPES } from "../infra/google/google-auth.ts";
import type { CalendarConnectionService } from "./calendar-connection.service.ts";

/** O pedido mais barato de cada serviço: diz se o Google o atende mesmo com a permissão dada. */
export type GoogleProbes = Record<GoogleService, (refreshToken: string) => Promise<unknown>>;

const MISSING: GoogleConnectionResponse["services"] = {
  calendar: "missing",
  files: "missing",
  mail: "missing",
};

/** A situação de cada serviço do Google, para o Perfil mostrar em cada linha. */
export class GoogleAccessService {
  private readonly connectionService: CalendarConnectionService;
  /** `null`: este lugar não tem as credenciais do Google. */
  private readonly probes: GoogleProbes | null;

  constructor(connectionService: CalendarConnectionService, probes: GoogleProbes | null) {
    this.connectionService = connectionService;
    this.probes = probes;
  }

  async read(): Promise<GoogleConnectionResponse> {
    const services = await this.services().catch((error) => {
      console.error(error);
      return MISSING;
    });
    // Por último: se o Google recusou o acesso acima, a situação já sai certa.
    return { status: await this.connectionService.status(), services };
  }

  private async services(): Promise<GoogleConnectionResponse["services"]> {
    const used = await this.connectionService.use(async (google, refreshToken) => {
      const granted = await google.scopes(refreshToken);
      const state = async (service: GoogleService): Promise<GoogleServiceState> => {
        if (!SERVICE_SCOPES[service].every((scope) => granted.includes(scope))) return "missing";
        try {
          await this.probes?.[service](refreshToken);
          return "ready";
        } catch (error) {
          console.warn({ service, refused: String(error) });
          return "refused";
        }
      };
      const [calendar, files, mail] = await Promise.all([
        state("calendar"),
        state("files"),
        state("mail"),
      ]);
      return { calendar, files, mail };
    });
    return used?.result ?? MISSING;
  }
}
