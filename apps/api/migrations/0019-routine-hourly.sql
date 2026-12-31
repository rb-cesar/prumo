-- A rotina passa de horários escolhidos um a um para de hora em hora, entre um começo e um fim.
ALTER TABLE routine
  ADD COLUMN starts_at text NOT NULL DEFAULT '07:00',
  ADD COLUMN ends_at text NOT NULL DEFAULT '22:00',
  DROP COLUMN times;
