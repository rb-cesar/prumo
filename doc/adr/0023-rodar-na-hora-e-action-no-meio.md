# 0023. Action no meio do fluxo e rodar na hora

- Data: 2026-12-24

## Decisão

- Uma Action não encerra mais o caminho: passa adiante o que recebeu mais o que ela fez (`delivers`).
- Trigger "Rodar na mão". O fluxo roda na hora (`POST /flows/:id/runs`), ligado ou não, inteiro ou só o
  que leva até um Node. Só começa assim quem não depende de um acontecimento (`startsNow`).
- GitHub ganha "Listar pull requests" e "Listar issues", que só leem.
- A folha do Node mostra o que entrou e saiu na última execução, com os dados de verdade.

Sem migração: só se acrescentou. Substitui "depois de uma Action o fluxo acaba" (ADR 0019).
