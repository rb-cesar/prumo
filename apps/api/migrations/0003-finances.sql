CREATE TABLE envelopes (
  id text PRIMARY KEY,
  name text NOT NULL CHECK (btrim(name) <> ''),
  budget_in_cents bigint NOT NULL CHECK (budget_in_cents > 0),
  is_fixed boolean NOT NULL,
  -- Ordem na tela
  position integer NOT NULL UNIQUE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- Saldo inicial da conta. Sem a linha, ainda não foi informado.
CREATE TABLE account_settings (
  id integer PRIMARY KEY CHECK (id = 1),
  opening_balance_in_cents bigint NOT NULL CHECK (opening_balance_in_cents >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Todo gasto tem envelope, e só gasto tem.
ALTER TABLE transactions ADD COLUMN envelope_id text REFERENCES envelopes (id);

ALTER TABLE transactions ADD CONSTRAINT transactions_envelope_only_for_expense CHECK (
  (kind = 'expense') = (envelope_id IS NOT NULL)
);

CREATE INDEX transactions_date ON transactions (date);

-- Envelopes iniciais, com valores de exemplo.
INSERT INTO envelopes (id, name, budget_in_cents, is_fixed, position) VALUES
  ('housing', 'Moradia', 220000, true, 1),
  ('groceries', 'Mercado', 110000, false, 2),
  ('transport', 'Transporte', 45000, false, 3),
  ('leisure', 'Lazer', 40000, false, 4),
  ('health', 'Saúde', 30000, false, 5),
  ('subscriptions', 'Assinaturas', 15000, false, 6),
  ('dining', 'Restaurantes', 45000, false, 7);

ALTER TABLE envelopes ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_settings ENABLE ROW LEVEL SECURITY;