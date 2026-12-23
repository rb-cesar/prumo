# 0016 — Log de eventos

- **Data:** 2026-12-23
- **Status:** aceito (plano por etapas; esta é a etapa 1)
- **Referências:** ADRs 0011, 0013 e 0014

## Decisão

- Tudo o que acontece **dentro do Prumo** vai para um log só, a tabela `events`. Quem registra não sabe quem
  lê. O que vem de fora (Agenda, GitHub) não entra.
- Todo evento tem a mesma casca (`id`, `type`, `subject`, `actor`, `at`) e um `data` que muda por tipo.
- O pacote `packages/event-log` tem um especialista por tipo; a factory acha o especialista pelo `type`.
- A mudança e o evento são gravados **na mesma transação**, pelo repository de quem mudou.
- Os fluxos leem o log e marcam o que já leram. Um fluxo continua não disparando outro.

- A tela Hoje mostra a "Atividade" (`GET /activity`): as últimas cinco linhas. Eventos da mesma ação viram uma linha.

## Consequências

- A `task_events` fica guardada, sem uso. A migração 0012 copia o histórico; o `edited` antigo vira `editada`,
  sem o antes e o depois.
- O histórico na tela da tarefa continua igual: prazo e valor aparecem como edição.
- Milestones passam a registrar o que acontece com eles.
