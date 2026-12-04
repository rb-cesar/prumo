-- Histórico dos pedidos feitos no chat, para treinar a IA de novo: a frase, o que o motor respondeu e
-- como os cartões ficaram. Fica só no aparelho. Apagar gastos não apaga este histórico.
CREATE TABLE chat_requests (
  id TEXT PRIMARY KEY,
  phrase TEXT NOT NULL,
  sent_on TEXT NOT NULL,
  engine TEXT NOT NULL CHECK (engine IN ('rules', 'trained-model')),
  envelope_names TEXT NOT NULL,
  reply TEXT,
  failure TEXT,
  outcome TEXT CHECK (outcome IN ('confirmed', 'cancelled')),
  reviewed_cards TEXT,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
