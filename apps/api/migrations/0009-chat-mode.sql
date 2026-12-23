-- O chat também pesquisa, edita e exclui. Só os pedidos de criação servem para treinar a IA.
ALTER TABLE chat_requests
  ADD COLUMN mode text NOT NULL DEFAULT 'create'
  CHECK (mode IN ('create', 'find', 'edit', 'delete'));
