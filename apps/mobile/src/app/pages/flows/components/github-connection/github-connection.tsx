import { Icon } from "@/app/components/atoms/icon";
import { Field } from "@/app/components/molecules/field";
import { Notice } from "@/app/components/molecules/notice";
import { useGitHubConnection } from "./use-github-connection";

/** O cartão do conector do GitHub: em que pé está e onde se cola a chave de acesso. */
export function GitHubConnection() {
  const { state, view, actions } = useGitHubConnection();
  const { connection } = view;
  if (connection === null) return null;
  return (
    <article className="card run-card">
      <span className="list-row-icon">
        <Icon name="github" size={19} />
      </span>
      <div className="grow">
        <h3 className="list-row-title">GitHub</h3>
        <p className="small muted">{connection.text}</p>
        {connection.asksToken ? (
          <form
            className="stack mt-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              void actions.connect();
            }}
          >
            <Field label="Chave de acesso">
              <Field.Input type="password" value={state.token} onChange={actions.write} />
            </Field>
            <button
              className="btn btn-secondary btn-block"
              type="button"
              onClick={actions.openKeys}
            >
              Criar a chave no GitHub
            </button>
            <button
              className="btn btn-primary btn-block"
              type="submit"
              disabled={view.isWriting || state.token.trim() === ""}
            >
              Conectar
            </button>
          </form>
        ) : (
          <button
            className="btn btn-secondary btn-block mt-2.5"
            type="button"
            disabled={view.isWriting}
            onClick={() => void actions.disconnect()}
          >
            Desconectar
          </button>
        )}
        <Notice text={view.noticeText} />
      </div>
    </article>
  );
}
