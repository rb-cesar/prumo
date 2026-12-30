import { Icon } from "@/app/components/atoms/icon";
import { Notice } from "@/app/components/molecules/notice";
import { useGoogleFilesConnection } from "./use-google-files-connection";

/** O cartão das Planilhas e do Drive: usa a mesma conta da Agenda, com mais uma permissão. */
export function GoogleFilesConnection() {
  const { view, actions } = useGoogleFilesConnection();
  if (view.text === null) return null;
  return (
    <article className="card run-card">
      <span className="list-row-icon">
        <Icon name="sheet" size={19} />
      </span>
      <div className="grow">
        <h3 className="list-row-title">Planilhas e Drive</h3>
        <p className="small muted">{view.text}</p>
        {view.canAllow ? (
          <button
            className="btn btn-secondary btn-block mt-2.5"
            type="button"
            onClick={() => void actions.allow()}
          >
            Liberar
          </button>
        ) : null}
        <Notice text={view.noticeText} />
      </div>
    </article>
  );
}
