-- A hora da última olhada na caixa de entrada; nula enquanto nenhum fluxo escuta o Gmail.
ALTER TABLE google_connection ADD COLUMN mail_checked_at timestamptz;
