import { Icon } from "@/app/components/atoms/icon";
import { Notice } from "@/app/components/molecules/notice";
import { useCalendarConnection } from "./use-calendar-connection";

/** O cartão do conector da Agenda: em que pé está e o botão para conectar ou desconectar. */
export function CalendarConnection() {
  const { view, actions } = useCalendarConnection();
  const { connection } = view;
  if (connection === null) return null;
  const { action } = connection;
  return (
    <article className="card run-card">
      <span className="list-row-icon">
        <Icon name="calendar" size={19} />
      </span>
      <div className="grow">
        <h3 className="list-row-title">Agenda do Google</h3>
        <p className="small muted">{connection.text}</p>
        {action === null ? null : (
          <button
            className="btn btn-secondary btn-block mt-2.5"
            type="button"
            disabled={view.isWriting}
            onClick={() => void actions.act(action)}
          >
            {connection.label}
          </button>
        )}
        <Notice text={view.noticeText} />
      </div>
    </article>
  );
}
