-- Metas (doc/business-rules/goals.md). O guardado é calculado: valor inicial mais os aportes.
CREATE TABLE goals (
  id uuid PRIMARY KEY,
  title text NOT NULL CHECK (btrim(title) <> ''),
  target_in_cents bigint NOT NULL CHECK (target_in_cents > 0),
  initial_saved_in_cents bigint NOT NULL CHECK (initial_saved_in_cents >= 0),
  due_date date NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- Lançamentos (doc/business-rules/finances.md).
CREATE TABLE transactions (
  id uuid PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('expense', 'income', 'saving')),
  description text NOT NULL CHECK (btrim(description) <> ''),
  amount_in_cents bigint NOT NULL CHECK (amount_in_cents > 0),
  date date NOT NULL,
  -- Excluir a meta não apaga os aportes (BR-M07).
  goal_id uuid REFERENCES goals (id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT transactions_goal_only_for_saving CHECK (goal_id IS NULL OR kind = 'saving')
);

CREATE INDEX transactions_goal_id ON transactions (goal_id) WHERE goal_id IS NOT NULL;

ALTER TABLE goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
