-- Tarefa e dinheiro viram uma coisa só: a tarefa pode ter um valor, e fechada quer dizer pago ou
-- recebido. Ela também pode pertencer a um milestone. Saem o ciclo semanal, o backlog e as metas.
-- As tabelas antigas ficam guardadas, sem uso. Nenhum registro é apagado aqui.
ALTER TABLE tasks RENAME TO legacy_tasks;
ALTER INDEX tasks_pkey RENAME TO legacy_tasks_pkey;
ALTER INDEX tasks_cycle_start RENAME TO legacy_tasks_cycle_start;
ALTER TABLE transactions RENAME TO legacy_transactions;

CREATE TABLE milestones (
  id uuid PRIMARY KEY,
  title text NOT NULL CHECK (btrim(title) <> ''),
  due_date date,
  closed_date date,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE tasks (
  id uuid PRIMARY KEY,
  title text NOT NULL CHECK (btrim(title) <> ''),
  status text NOT NULL CHECK (status IN ('open', 'closed')),
  priority text NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
  due_date date,
  -- Horário do dia, "HH:MM".
  due_time text CHECK (due_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  milestone_id uuid REFERENCES milestones (id),
  amount_in_cents bigint CHECK (amount_in_cents > 0),
  money_direction text CHECK (money_direction IN ('expense', 'income')),
  envelope_id text REFERENCES envelopes (id),
  -- Com valor, o dia em que foi pago ou recebido.
  closed_date date,
  -- clock_timestamp: as gravadas na mesma transação mantêm a ordem.
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT tasks_time_needs_due_date
    CHECK (due_time IS NULL OR due_date IS NOT NULL),
  CONSTRAINT tasks_amount_needs_direction
    CHECK ((amount_in_cents IS NULL) = (money_direction IS NULL)),
  CONSTRAINT tasks_envelope_only_for_expense
    CHECK (envelope_id IS NULL OR (money_direction IS NOT NULL AND money_direction = 'expense')),
  CONSTRAINT tasks_closed_has_date
    CHECK ((status = 'closed') = (closed_date IS NOT NULL))
);

CREATE INDEX tasks_milestone_id ON tasks (milestone_id) WHERE milestone_id IS NOT NULL;

-- O que aconteceu com cada tarefa, na ordem. Só se acrescenta.
CREATE TABLE task_events (
  sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  task_id uuid NOT NULL REFERENCES tasks (id),
  kind text NOT NULL CHECK (kind IN ('created', 'edited', 'closed', 'reopened', 'removed')),
  origin text NOT NULL CHECK (origin IN ('person', 'chat', 'flow')),
  happened_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX task_events_task_id ON task_events (task_id);

ALTER TABLE milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_events ENABLE ROW LEVEL SECURITY;

-- Tarefas em aberto: continuam iguais, com o valor que tinham.
INSERT INTO tasks (id, title, status, priority, due_date, due_time, amount_in_cents, money_direction,
                   envelope_id, created_at, updated_at)
SELECT id, title, 'open', priority, due_date, due_time, amount_in_cents, money_direction,
       envelope_id, created_at, updated_at
  FROM legacy_tasks
 WHERE deleted_at IS NULL AND stage <> 'done';

-- O lançamento que cada tarefa concluída gerou: o primeiro, se houver mais de um.
CREATE TEMPORARY TABLE posted ON COMMIT DROP AS
SELECT DISTINCT ON (t.task_id) t.*
  FROM legacy_transactions t
  JOIN legacy_tasks done ON done.id = t.task_id
 WHERE t.deleted_at IS NULL AND t.kind IN ('expense', 'income')
   AND done.deleted_at IS NULL AND done.stage = 'done'
 ORDER BY t.task_id, t.updated_at, t.id;

-- Tarefas concluídas: o valor é o do lançamento. A que foi concluída sem lançar fica sem valor, porque
-- nunca contou no saldo.
INSERT INTO tasks (id, title, status, priority, due_date, due_time, amount_in_cents, money_direction,
                   envelope_id, closed_date, created_at, updated_at)
SELECT done.id, done.title, 'closed', done.priority, done.due_date, done.due_time,
       posted.amount_in_cents, posted.kind, posted.envelope_id,
       COALESCE(posted.date, done.done_date), done.created_at, done.updated_at
  FROM legacy_tasks done
  LEFT JOIN posted ON posted.task_id = done.id
 WHERE done.deleted_at IS NULL AND done.stage = 'done';

-- Os outros lançamentos viram tarefas fechadas no dia deles. O aporte em meta vira despesa sem envelope,
-- que mantém o saldo sem gastar o orçamento.
INSERT INTO tasks (id, title, status, priority, amount_in_cents, money_direction, envelope_id,
                   closed_date, created_at, updated_at)
SELECT id, description, 'closed', 'medium', amount_in_cents,
       CASE kind WHEN 'income' THEN 'income' ELSE 'expense' END,
       envelope_id, date, updated_at, updated_at
  FROM legacy_transactions
 WHERE deleted_at IS NULL AND id NOT IN (SELECT id FROM posted);
