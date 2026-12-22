-- Conversas do chat (BR-C13). Os pedidos também servem para treinar a IA.
CREATE TABLE chat_sessions (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE chat_requests (
  id uuid PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES chat_sessions (id),
  phrase text NOT NULL CHECK (btrim(phrase) <> ''),
  -- O dia que o motor recebeu: dá sentido a "ontem" e "sexta".
  sent_on date NOT NULL,
  engine text NOT NULL CHECK (engine IN ('rules', 'trained-model')),
  envelope_names jsonb NOT NULL,
  -- O que o motor respondeu, mesmo fora do formato.
  reply jsonb,
  failure text,
  outcome text CHECK (outcome IN ('confirmed', 'cancelled')),
  reviewed_cards jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT chat_requests_review_is_complete
    CHECK ((outcome IS NULL) = (reviewed_cards IS NULL))
);

CREATE INDEX chat_requests_session_id ON chat_requests (session_id);

ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_requests ENABLE ROW LEVEL SECURITY;
