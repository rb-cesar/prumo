# 0012 — Tarefas como issues, com o dinheiro dentro delas

- **Data:** 2026-12-22
- **Status:** aceita pelo dono do produto em 2026-12-22
- **O que muda nos outros ADRs:**
  - 0011: saem metas, ciclo semanal, backlog, histórico e o `POST /cycles/settle`; `app/components/molecules/`
    ganha o `screen`, a estrutura de uma tela; a etapa que converte o que já estava gravado passa a ser a migração
    `0007`.
- **Mudado depois:** pelo ADR 0013, que põe os fluxos.
- **Referências:** ADR 0011; `doc/design/pedidos.md`

## Contexto

O dono do produto redesenhou o app: tarefas passam a funcionar como issues, agrupadas em milestones, e uma tarefa
pode guardar uma receita ou uma despesa. Metas, ciclo semanal, backlog e histórico saem.

## Decisão

### Um registro só para tarefa e dinheiro

- A tarefa tem `status` (`open` ou `closed`), `closedDate`, `milestoneId` e `money`, que é **opcional**: valor,
  sentido (`expense` ou `income`) e, só na despesa, um envelope opcional.
- Aberta com valor é a pagar ou a receber. Fechada é paga ou recebida, no dia em que foi fechada.
- Um gasto avulso é uma tarefa que já nasce fechada. Não existe lançamento guardado: a API calcula o que foi pago e
  recebido a partir das tarefas (`LedgerService`), e Finanças é uma visão delas.
- Excluir um milestone deixa as tarefas dele soltas.

### O que aconteceu com cada tarefa

`task_events` guarda `created`, `edited`, `closed`, `reopened` e `removed`, com o instante e a origem (`person`,
`chat` ou `flow`). O repository grava a tarefa e o evento juntos, ou nenhum dos dois. É desse registro que a
automação vai ler o que mudou.

### O que já estava gravado no servidor

A migração `0007-milestones-and-issues.sql` converte tarefas e lançamentos. **Nada é apagado:** as tabelas antigas
ficam como `legacy_tasks` e `legacy_transactions`, e as de metas e ciclos ficam como estavam, sem código.

Isso não alcança o que está no SQLite de um celular com a versão anterior ao ADR 0011: aqueles dados continuam só
no aparelho.

## Consequências

- Saem as telas de metas, histórico, ciclo e backlog, e o que só elas usavam na API.
- A aba Fluxos existe sem conteúdo até a automação chegar, e o botão do meio abre o chat de texto até a voz chegar.
- O que se pede à IA não muda, então não há treino novo.
- O ADR 0011 e o diário citam os nomes da época.
