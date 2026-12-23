-- Como os cartões de tarefa ficaram depois da conferência: é o gabarito para treinar a IA.
-- Pedidos antigos ficam sem, porque só os cartões de gasto eram guardados.
ALTER TABLE chat_requests ADD COLUMN reviewed_tasks jsonb;
