import { CalendarConnection } from "../calendar-connection";
import { GitHubConnection } from "../github-connection";
import { GoogleFilesConnection } from "../google-files-connection";

/** Os serviços de fora que os fluxos usam. Cada serviço novo entra aqui, com o cartão dele. */
export function ConnectionList() {
  return (
    <div className="stack">
      <CalendarConnection />
      <GoogleFilesConnection />
      <GitHubConnection />
    </div>
  );
}
