-- A rotina: a que horas roda, até onde cada parte dela já olhou e o que a última rodada achou.
CREATE TABLE routine (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  times jsonb NOT NULL DEFAULT '["07:00", "18:00"]',
  ran_at timestamptz,
  -- Por parte, o momento da última olhada que deu certo.
  checked jsonb NOT NULL DEFAULT '{}',
  report jsonb
);

INSERT INTO routine (id) VALUES (true);

ALTER TABLE routine ENABLE ROW LEVEL SECURITY;
