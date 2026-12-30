-- O nome com que a Yuna chama a pessoa. O saldo inicial passa a poder faltar: a linha agora é do perfil.
ALTER TABLE account_settings ADD COLUMN person_name text NOT NULL DEFAULT '';
ALTER TABLE account_settings ALTER COLUMN opening_balance_in_cents DROP NOT NULL;
