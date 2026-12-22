-- Tarefa e dinheiro viram uma coisa só: a tarefa pode ter um valor, e fechada quer dizer pago ou
-- recebido. Ela também pode pertencer a um milestone. Saem o ciclo semanal, o backlog e a etapa Fazendo.
-- As tabelas antigas ficam guardadas com outro nome. Nenhum registro do aparelho é apagado aqui.
ALTER TABLE tasks RENAME TO legacy_tasks;

ALTER TABLE transactions RENAME TO legacy_transactions;

CREATE TABLE milestones (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  due_date TEXT,
  closed_date TEXT,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'closed')),
  priority TEXT NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
  due_date TEXT,
  due_time TEXT,
  milestone_id TEXT REFERENCES milestones (id),
  amount_in_cents INTEGER CHECK (amount_in_cents > 0),
  money_direction TEXT CHECK (money_direction IN ('expense', 'income')),
  envelope_id TEXT,
  closed_date TEXT,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK ((status = 'closed') = (closed_date IS NOT NULL)),
  CHECK ((amount_in_cents IS NULL) = (money_direction IS NULL))
);

CREATE INDEX tasks_milestone_id ON tasks (milestone_id);

-- O que aconteceu com cada tarefa, na ordem. Só se acrescenta.
CREATE TABLE task_events (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL REFERENCES tasks (id),
  kind TEXT NOT NULL CHECK (kind IN ('created', 'edited', 'closed', 'reopened', 'removed')),
  origin TEXT NOT NULL CHECK (origin IN ('person', 'chat', 'flow')),
  happened_at TEXT NOT NULL
);

CREATE INDEX task_events_task_id ON task_events (task_id);

-- Tarefas em aberto: continuam iguais, com o valor que tinham.
INSERT INTO tasks (id, title, status, priority, due_date, due_time, amount_in_cents, money_direction,
                   envelope_id, closed_date, updated_at)
SELECT id, title, 'open', priority, due_date, due_time, amount_in_cents, money_direction,
       envelope_id, NULL, updated_at
  FROM legacy_tasks
 WHERE deleted_at IS NULL AND stage <> 'done'
 ORDER BY rowid;

-- Tarefas concluídas: o valor é o do lançamento que elas geraram. A que foi só concluída, sem lançar,
-- fica sem valor, porque nunca contou no saldo.
INSERT INTO tasks (id, title, status, priority, due_date, due_time, amount_in_cents, money_direction,
                   envelope_id, closed_date, updated_at)
SELECT done.id, done.title, 'closed', done.priority, done.due_date, done.due_time,
       posted.amount_in_cents, posted.kind, posted.envelope_id,
       COALESCE(posted.date, done.done_date, substr(done.updated_at, 1, 10)), done.updated_at
  FROM legacy_tasks AS done
  LEFT JOIN legacy_transactions AS posted ON posted.rowid = (
    SELECT MIN(candidate.rowid) FROM legacy_transactions AS candidate
     WHERE candidate.task_id = done.id AND candidate.deleted_at IS NULL
       AND candidate.kind IN ('expense', 'income')
  )
 WHERE done.deleted_at IS NULL AND done.stage = 'done'
 ORDER BY done.rowid;

-- Os outros lançamentos viram tarefas fechadas no dia deles. O aporte em meta vira despesa sem envelope,
-- que mantém o saldo sem gastar o orçamento.
INSERT INTO tasks (id, title, status, priority, amount_in_cents, money_direction, envelope_id,
                   closed_date, updated_at)
SELECT loose.id, loose.description, 'closed', 'medium', loose.amount_in_cents,
       CASE loose.kind WHEN 'income' THEN 'income' ELSE 'expense' END,
       loose.envelope_id, loose.date, loose.updated_at
  FROM legacy_transactions AS loose
 WHERE loose.deleted_at IS NULL
   AND loose.rowid NOT IN (
     SELECT MIN(posted.rowid) FROM legacy_transactions AS posted
       JOIN legacy_tasks AS done ON done.id = posted.task_id
      WHERE posted.deleted_at IS NULL AND posted.kind IN ('expense', 'income')
        AND done.deleted_at IS NULL AND done.stage = 'done'
      GROUP BY posted.task_id
   )
 ORDER BY loose.rowid;
