-- O log de eventos: tudo o que acontece dentro do Prumo, num formato só (ADR 0016). Só se acrescenta.
CREATE TABLE events (
  sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  -- "task.closed", "milestone.created"... O formato do data de cada tipo está em packages/event-log.
  type text NOT NULL,
  subject_kind text NOT NULL CHECK (subject_kind IN ('task', 'milestone')),
  subject_id uuid NOT NULL,
  actor text NOT NULL CHECK (actor IN ('person', 'chat', 'flow')),
  at timestamptz NOT NULL DEFAULT now(),
  data json NOT NULL,
  is_read_by_flows boolean NOT NULL DEFAULT false,
  -- De qual linha da task_events veio: copiar de novo não repete.
  legacy_sequence bigint UNIQUE
);

CREATE INDEX events_subject_id ON events (subject_id);
CREATE INDEX events_at ON events (at DESC, sequence DESC);
CREATE INDEX events_unread_by_flows ON events (sequence) WHERE NOT is_read_by_flows;

ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- O histórico que já existia. A task_events não guardava o antes e o depois: "edited" vira "editada",
-- com o título de hoje. A tabela antiga fica guardada, sem uso.
-- Pode rodar de novo, para alcançar o que a API antiga gravou até ser trocada.
INSERT INTO events (type, subject_kind, subject_id, actor, at, data, is_read_by_flows,
                    legacy_sequence)
SELECT 'task.' || old.kind, 'task', old.task_id, old.origin, old.happened_at,
       CASE old.kind
         WHEN 'edited' THEN json_build_object('title', tasks.title, 'fields', json_build_array())
         ELSE json_build_object('title', tasks.title)
       END,
       old.is_read_by_flows, old.sequence
  FROM task_events old
  JOIN tasks ON tasks.id = old.task_id
 ORDER BY old.sequence
ON CONFLICT (legacy_sequence)
  DO UPDATE SET is_read_by_flows = events.is_read_by_flows OR excluded.is_read_by_flows;
