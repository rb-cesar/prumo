-- Automação: os fluxos montados pela pessoa, as execuções e os passos de cada execução.
CREATE TABLE flows (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  -- JSON com os blocos e as ligações.
  diagram TEXT NOT NULL,
  -- Desde quando observa (ISO, UTC). Nulo é desligado.
  active_since TEXT,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE flow_runs (
  id TEXT PRIMARY KEY,
  flow_id TEXT NOT NULL,
  flow_name TEXT NOT NULL,
  -- O diagrama como estava no começo da execução.
  diagram TEXT NOT NULL,
  task_id TEXT,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX flow_runs_started_at ON flow_runs (started_at);

CREATE TABLE flow_steps (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  status TEXT NOT NULL,
  input TEXT NOT NULL,
  output TEXT,
  -- Por qual saída do bloco os dados seguiram.
  port TEXT,
  resume_at TEXT,
  failure TEXT,
  failure_detail TEXT,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX flow_steps_run_id ON flow_steps (run_id);
CREATE INDEX flow_steps_status ON flow_steps (status);

-- Até onde o motor já leu os acontecimentos das tarefas (task_events). Começa no fim: o que aconteceu
-- antes de existir automação não dispara nada.
CREATE TABLE flow_cursor (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_sequence INTEGER NOT NULL
);

INSERT INTO flow_cursor (id, last_sequence)
SELECT 1, COALESCE(MAX(sequence), 0) FROM task_events;
