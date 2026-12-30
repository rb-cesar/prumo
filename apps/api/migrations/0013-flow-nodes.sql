-- Os Nodes novos do TramaFlow mudam o formato do desenho. Os fluxos de antes continuam no banco, mas
-- saem da tela: o app começa com a lista vazia. As execuções deles ficam guardadas, fora do histórico.
UPDATE flow_steps
   SET status = 'cancelled', updated_at = now()
 WHERE status IN ('pending', 'approved', 'waiting', 'needs-approval');

UPDATE flow_runs
   SET status = 'cancelled', updated_at = now()
 WHERE status IN ('running', 'waiting', 'needs-approval');

ALTER TABLE flow_runs ADD COLUMN archived_at timestamptz;
UPDATE flow_runs SET archived_at = now();

UPDATE flows
   SET deleted_at = now(), active_since = NULL, updated_at = now()
 WHERE deleted_at IS NULL;
