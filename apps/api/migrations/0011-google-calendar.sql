-- A ligação com a Agenda do Google: uma conta só, a da pessoa.
CREATE TABLE google_connection (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  -- O pedido de autorização em andamento. Vale uma vez.
  pending_state text,
  state_expires_at timestamptz,
  -- Nulo enquanto a pessoa não autorizou.
  refresh_token text,
  -- De onde a agenda continua a contar o que mudou.
  sync_token text,
  synced_at timestamptz,
  -- O Google recusou o acesso: é preciso conectar de novo.
  needs_reconnect boolean NOT NULL DEFAULT false
);

-- Qual evento representa qual tarefa, e o que o próprio Prumo escreveu na agenda.
CREATE TABLE calendar_links (
  event_id text PRIMARY KEY,
  task_id uuid REFERENCES tasks (id),
  -- A versão que o Prumo deixou no evento: ela não conta como mudança da pessoa.
  written_version text
);

CREATE INDEX calendar_links_task_id ON calendar_links (task_id);

ALTER TABLE google_connection ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_links ENABLE ROW LEVEL SECURITY;
