-- As chaves que deixam um aparelho usar a API. Guarda só o hash: quem ler o banco não consegue entrar.
CREATE TABLE access_keys (
  id uuid PRIMARY KEY,
  key_hash text NOT NULL UNIQUE,
  device_name text NOT NULL CHECK (btrim(device_name) <> ''),
  created_at timestamptz NOT NULL,
  -- Vazio enquanto a chave vale.
  revoked_at timestamptz
);

-- Uma chave ativa por aparelho; as canceladas ficam como histórico.
CREATE UNIQUE INDEX access_keys_one_active_per_device
  ON access_keys (device_name) WHERE revoked_at IS NULL;

-- O Supabase publica as tabelas numa API própria. Ligado e sem nenhuma permissão, o RLS fecha essa
-- porta; a API do Prumo continua entrando, porque é a dona da tabela.
ALTER TABLE access_keys ENABLE ROW LEVEL SECURITY;
