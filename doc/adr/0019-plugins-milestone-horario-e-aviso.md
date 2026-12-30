# 0019 — Plugins Milestone, Horário e Aviso

Data: 2026-12-23

## Decisão

Os blocos que ainda tinham o formato antigo passam a ser plugins, como o de Tarefa (ADR 0017).

- **Milestone:** o Trigger pede um milestone e o que acontece (tarefa criada ou concluída). A Action cria uma
  tarefa nele. Título, prazo e valor são do Node anterior ou escritos na Action. Receita ou despesa é escolha.
- **Horário:** só Trigger, todo dia numa hora.
- **Aviso:** só Action, com a mensagem. Sai na hora.
- Saem as opções "qualquer milestone", "já concluída" e aviso marcado para depois.
- Os tipos novos são `milestone-trigger`, `milestone-action`, `schedule-trigger` e `notice-action`. Não há
  migração: não existia fluxo guardado com os tipos antigos.
