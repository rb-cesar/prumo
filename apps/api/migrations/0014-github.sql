-- A ligação com o GitHub: a chave de acesso que a pessoa criou e até onde cada repositório foi lido.
CREATE TABLE github_connection (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  -- Nulo enquanto a pessoa não conectou.
  token text,
  -- Por repositório, a hora da última olhada (JSON).
  cursors text,
  -- O GitHub recusou a chave: é preciso conectar de novo.
  needs_reconnect boolean NOT NULL DEFAULT false
);

-- O que um passo de fluxo escreveu no GitHub: não escreve duas vezes nem volta como novidade.
CREATE TABLE github_writes (
  step_id text PRIMARY KEY,
  repository text NOT NULL,
  issue_number integer NOT NULL,
  kind text NOT NULL CHECK (kind IN ('create', 'comment', 'close')),
  link text NOT NULL,
  -- A hora do fechamento que o Prumo fez.
  closed_at timestamptz
);

CREATE INDEX github_writes_issue ON github_writes (repository, issue_number);

ALTER TABLE github_connection ENABLE ROW LEVEL SECURITY;
ALTER TABLE github_writes ENABLE ROW LEVEL SECURITY;
