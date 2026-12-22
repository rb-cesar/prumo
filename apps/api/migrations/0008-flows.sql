-- Automação: os fluxos montados pela pessoa, as execuções, os passos e os avisos para o celular.
-- As colunas json (e não jsonb) guardam a ordem dos campos: é nela que o script mostra os argumentos.
CREATE TABLE flows (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (btrim(name) <> ''),
  -- Os blocos e as ligações.
  diagram json NOT NULL,
  -- Desde quando observa. Nulo é desligado.
  active_since timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE flow_runs (
  id text PRIMARY KEY,
  flow_id uuid NOT NULL REFERENCES flows (id),
  flow_name text NOT NULL,
  -- O diagrama como estava no começo da execução.
  diagram json NOT NULL,
  task_id uuid REFERENCES tasks (id),
  status text NOT NULL CHECK (status IN
    ('running', 'waiting', 'needs-approval', 'done', 'failed', 'refused', 'cancelled')),
  started_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX flow_runs_started_at ON flow_runs (started_at DESC);
CREATE INDEX flow_runs_unfinished ON flow_runs (flow_id)
  WHERE status IN ('running', 'waiting', 'needs-approval');

CREATE TABLE flow_steps (
  id text PRIMARY KEY,
  -- A ordem em que entrou na fila.
  position bigint GENERATED ALWAYS AS IDENTITY,
  run_id text NOT NULL REFERENCES flow_runs (id),
  node_id text NOT NULL,
  status text NOT NULL CHECK (status IN
    ('pending', 'approved', 'waiting', 'needs-approval', 'done', 'failed', 'refused', 'cancelled')),
  input json NOT NULL,
  output json,
  -- Por qual saída do bloco os dados seguiram.
  port text CHECK (port IN ('out', 'yes', 'no')),
  resume_at timestamptz,
  failure text,
  failure_detail text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX flow_steps_run_id ON flow_steps (run_id);
CREATE INDEX flow_steps_queue ON flow_steps (position)
  WHERE status IN ('pending', 'approved', 'waiting');

-- O id é o do passo que avisou: repetir o passo não avisa duas vezes.
CREATE TABLE flow_notices (
  id text PRIMARY KEY,
  text text NOT NULL,
  -- Nulo é assim que o celular receber.
  show_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- Quando o celular recebeu.
  delivered_at timestamptz
);

CREATE INDEX flow_notices_undelivered ON flow_notices (created_at) WHERE delivered_at IS NULL;

-- O que os fluxos já leram. O que aconteceu antes de existir automação nasce lido e não dispara nada.
ALTER TABLE task_events ADD COLUMN is_read_by_flows boolean NOT NULL DEFAULT true;
ALTER TABLE task_events ALTER COLUMN is_read_by_flows SET DEFAULT false;
CREATE INDEX task_events_unread_by_flows ON task_events (sequence) WHERE NOT is_read_by_flows;

ALTER TABLE flows ENABLE ROW LEVEL SECURITY;
ALTER TABLE flow_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE flow_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE flow_notices ENABLE ROW LEVEL SECURITY;
