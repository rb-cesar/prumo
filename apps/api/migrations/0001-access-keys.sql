-- Chaves de acesso dos aparelhos. Só o hash é guardado.
CREATE TABLE access_keys (
  id uuid PRIMARY KEY,
  key_hash text NOT NULL UNIQUE,
  device_name text NOT NULL CHECK (btrim(device_name) <> ''),
  created_at timestamptz NOT NULL,
  -- Preenchido quando a chave é cancelada.
  revoked_at timestamptz
);

-- Uma chave ativa por aparelho.
CREATE UNIQUE INDEX access_keys_one_active_per_device
  ON access_keys (device_name) WHERE revoked_at IS NULL;

-- RLS sem nenhuma permissão: fecha a API automática do Supabase.
ALTER TABLE access_keys ENABLE ROW LEVEL SECURITY;
