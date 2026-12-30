-- O evento que a própria tarefa pôs na agenda: a agenda dele, para mudar e apagar junto. Nulo nos outros
-- vínculos, como o do fluxo que criou uma tarefa a partir de um evento, que é da pessoa.
ALTER TABLE calendar_links ADD COLUMN mirror_calendar_id text;

-- A tarefa também muda pelo que se muda direto na agenda.
ALTER TABLE events DROP CONSTRAINT events_actor_check;
ALTER TABLE events ADD CONSTRAINT events_actor_check CHECK (actor IN ('person', 'chat', 'flow', 'calendar'));
