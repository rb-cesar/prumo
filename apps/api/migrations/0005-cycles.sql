-- Ciclos (doc/business-rules/history.md): o fechamento (BR-H08) e a revisão (BR-H06).
CREATE TABLE cycle_closings (
  -- O domingo que começa o ciclo.
  cycle_start date PRIMARY KEY CHECK (extract(dow FROM cycle_start) = 0),
  -- Quantas tarefas o ciclo tinha quando acabou.
  planned_count integer NOT NULL CHECK (planned_count > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Vazio enquanto o fechamento existe.
  deleted_at timestamptz
);

CREATE TABLE cycle_reviews (
  cycle_start date PRIMARY KEY CHECK (extract(dow FROM cycle_start) = 0),
  -- A resposta que a pessoa deixou em branco fica como "—".
  worked text NOT NULL CHECK (btrim(worked) <> ''),
  hindered text NOT NULL CHECK (btrim(hindered) <> ''),
  change_next text NOT NULL CHECK (btrim(change_next) <> ''),
  saved_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Vazio enquanto a revisão existe.
  deleted_at timestamptz
);

-- Fecha as tabelas na API própria do Supabase, como em `goals`.
ALTER TABLE cycle_closings ENABLE ROW LEVEL SECURITY;
ALTER TABLE cycle_reviews ENABLE ROW LEVEL SECURITY;
