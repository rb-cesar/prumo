import { BottomSheet } from "@/app/components/molecules/bottom-sheet";
import { Segmented } from "@/app/components/molecules/segmented";
import type { NewTaskForm } from "./add-task-sheet.mapper";
import { useAddTaskSheet } from "./use-add-task-sheet";

type AddTaskSheetProps = { cycleLabel: string; onClose: () => void };

export function AddTaskSheet({ cycleLabel, onClose }: AddTaskSheetProps) {
  const { state, view, actions } = useAddTaskSheet({ cycleLabel, onClose });
  const { form } = view;

  return (
    <BottomSheet onClose={onClose}>
      <BottomSheet.Title>Nova tarefa</BottomSheet.Title>
      <div className="field">
        <label className="field-label" htmlFor="new-task-title">
          O que precisa ser feito?
        </label>
        <input
          className="input"
          id="new-task-title"
          type="text"
          autoComplete="off"
          placeholder="Ex.: Pagar o seguro do carro"
          value={form.title}
          onChange={(event) => actions.change("title", event.target.value)}
        />
      </div>
      <div className="field-row">
        <div className="field">
          <label className="field-label" htmlFor="new-task-due">
            Prazo
          </label>
          <input
            className="input"
            id="new-task-due"
            type="date"
            value={form.dueDate}
            onChange={(event) => actions.changeDueDate(event.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="new-task-priority">
            Prioridade
          </label>
          <select
            className="select"
            id="new-task-priority"
            value={form.priority}
            onChange={(event) =>
              actions.change("priority", event.target.value as NewTaskForm["priority"])
            }
          >
            <option value="high">Alta</option>
            <option value="medium">Média</option>
            <option value="low">Baixa</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="new-task-time">
          Horário (opcional)
        </label>
        <input
          className="input"
          id="new-task-time"
          type="time"
          disabled={view.isTimeDisabled}
          value={form.dueTime}
          onChange={(event) => actions.change("dueTime", event.target.value)}
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="new-task-amount">
          Valor, se tiver (opcional)
        </label>
        <input
          className="input numeric"
          id="new-task-amount"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={form.amountText}
          onChange={(event) => actions.change("amountText", event.target.value)}
        />
      </div>
      {view.hasAmount ? (
        <div className="field">
          <span className="field-label">Esse valor é</span>
          <Segmented
            kind="choice"
            label="Sentido do valor"
            value={form.direction}
            onChange={(value) => actions.change("direction", value)}
            options={[
              { value: "expense", label: "A pagar" },
              { value: "income", label: "A receber" },
            ]}
          />
        </div>
      ) : null}
      <div className="field">
        <span className="field-label">Entra em</span>
        <Segmented
          kind="choice"
          label="Onde a tarefa entra"
          value={form.placement}
          onChange={(value) => actions.change("placement", value)}
          options={view.placementOptions}
        />
      </div>
      {view.errorText === null ? null : (
        <p className="form-error" role="alert">
          {view.errorText}
        </p>
      )}
      <button
        className="btn btn-primary btn-block"
        type="button"
        disabled={state.isWriting}
        onClick={actions.submit}
      >
        Salvar
      </button>
      <button className="btn btn-secondary btn-block" type="button" onClick={onClose}>
        Cancelar
      </button>
    </BottomSheet>
  );
}
