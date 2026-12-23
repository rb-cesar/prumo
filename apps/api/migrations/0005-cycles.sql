-- Fechamento (BR-H08) e revisão (BR-H06) dos ciclos.
CREATE TABLE cycle_closings (
  -- O domingo que começa o ciclo.
  cycle_start date PRIMARY KEY CHECK (extract(dow FROM cycle_start) = 0),
  -- Total de tarefas do ciclo quando ele acabou.
  planned_count integer NOT NULL CHECK (planned_count > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE cycle_reviews (
  cycle_start date PRIMARY KEY CHECK (extract(dow FROM cycle_start) = 0),
  -- Resposta em branco é gravada como "—".
  worked text NOT NULL CHECK (btrim(worked) <> ''),
  hindered text NOT NULL CHECK (btrim(hindered) <> ''),
  change_next text NOT NULL CHECK (btrim(change_next) <> ''),
  saved_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE cycle_closings ENABLE ROW LEVEL SECURITY;
ALTER TABLE cycle_reviews ENABLE ROW LEVEL SECURITY;
