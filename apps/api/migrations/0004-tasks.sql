-- Tarefas (doc/business-rules/tasks.md).
CREATE TABLE tasks (
  id uuid PRIMARY KEY,
  title text NOT NULL CHECK (btrim(title) <> ''),
  stage text NOT NULL CHECK (stage IN ('todo', 'doing', 'done')),
  priority text NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
  due_date date,
  -- Horário do dia, "HH:MM".
  due_time text CHECK (due_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  -- O domingo que começa o ciclo; vazio é o backlog.
  cycle_start date CHECK (extract(dow FROM cycle_start) = 0),
  amount_in_cents bigint CHECK (amount_in_cents > 0),
  money_direction text CHECK (money_direction IN ('expense', 'income')),
  envelope_id text REFERENCES envelopes (id),
  done_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Vazio enquanto a tarefa existe.
  deleted_at timestamptz,
  CONSTRAINT tasks_time_needs_due_date
    CHECK (due_time IS NULL OR due_date IS NOT NULL),
  CONSTRAINT tasks_amount_needs_direction
    CHECK ((amount_in_cents IS NULL) = (money_direction IS NULL)),
  CONSTRAINT tasks_envelope_only_for_expense
    CHECK (envelope_id IS NULL OR (money_direction IS NOT NULL AND money_direction = 'expense')),
  CONSTRAINT tasks_doing_only_in_cycle
    CHECK (stage <> 'doing' OR cycle_start IS NOT NULL),
  CONSTRAINT tasks_done_has_date
    CHECK ((stage = 'done') = (done_date IS NOT NULL))
);

CREATE INDEX tasks_cycle_start ON tasks (cycle_start);

-- A tarefa que gerou o lançamento ao ser concluída; vazio se foi digitado à mão.
ALTER TABLE transactions ADD COLUMN task_id uuid REFERENCES tasks (id);

CREATE INDEX transactions_task_id ON transactions (task_id) WHERE task_id IS NOT NULL;

-- Fecha a tabela na API própria do Supabase, como em `goals`.
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;