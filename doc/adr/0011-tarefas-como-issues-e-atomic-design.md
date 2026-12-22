# 0011 — Tarefas como issues, finanças dentro delas e Atomic Design

- **Data:** 2026-12-22
- **Status:** aceita. Substitui, nos ADRs 0007 a 0009, a organização de `app/components/` e os exemplos com
  ciclo, metas e lançamentos. As camadas, o hook próprio e o que a tela importa não mudam.
- **Referências:** ADR 0007; ADR 0008; ADR 0009; ADR 0010; `doc/design/pedidos.md`

## Contexto

O dono do produto redesenhou o app: tarefas passam a funcionar como issues, agrupadas em milestones, e uma
tarefa pode guardar uma receita ou uma despesa. Metas, ciclo semanal, backlog e histórico saem. Ele também pediu
Clean Code, o S e o D do SOLID, camadas como as que já existem, e Atomic Design com Compound Component no
front-end.

## Decisão

### Um registro só para tarefa e dinheiro

- A tarefa tem `status` (`open` ou `closed`), `closedDate`, `milestoneId` e `money`, que é **opcional**: valor,
  sentido (`expense` ou `income`) e, só na despesa, um envelope opcional.
- Aberta com valor é a pagar ou a receber. Fechada é paga ou recebida, no dia em que foi fechada.
- Um gasto avulso é uma tarefa que já nasce fechada. Não existe lançamento guardado: `LedgerService` calcula o que
  foi pago e recebido a partir das tarefas, e a tela Finanças é uma visão delas.
- Excluir um milestone deixa as tarefas dele soltas.

### O que aconteceu com cada tarefa

`task_events` guarda `created`, `edited`, `closed`, `reopened` e `removed`, com o dia e a origem (`person`, `chat`
ou `automation`). O repository grava a tarefa e o evento juntos, ou nenhum dos dois. É desse registro que a
automação vai ler o que mudou.

### Dados que já existem

A migração `0008-milestones-and-issues.sql` copia tarefas e lançamentos para o formato novo. **Nada é apagado:** as
tabelas antigas ficam como `legacy_tasks` e `legacy_transactions`, e as de metas e revisões ficam como estavam, sem
tela. O saldo em conta não muda com a migração.

### Componentes compartilhados

```
src/app/components/
  atoms/       ícone, selo, barra de progresso, botão de fechar
  molecules/   campo, opções, linha de lista, cartão vazio
  organisms/   folha, barra de abas, lista de tarefas, formulários
  templates/   a estrutura de uma tela (`Screen`)
```

- Cada nível só usa os de baixo. Uma página usa qualquer um.
- **Compound Component** onde uma peça tem partes que se combinam: `Screen.Header`, `Field.Input`, `ListRow.Amount`,
  `BottomSheet.Submit`. As partes são propriedades da peça, e quem usa decide a ordem.
- Peça de uma tela só continua em `app/pages/<tela>/components/`, e as regras de pasta do ADR 0009 valem nos dois
  lugares.
- A preparação do que a página mostra fica em `<tela>-view.ts`, ao lado do hook, quando não é de uma peça.

## Consequências

- Saem as telas de metas, histórico, ciclo e backlog, com os services, controllers e repositories delas.
- A aba Fluxos existe sem conteúdo até a automação chegar, e o botão do meio abre o chat de texto até a voz chegar.
- O catálogo da IA e o texto enviado ao modelo treinado não mudam, então não há treino novo.
- ADRs anteriores e o diário citam os nomes da época.
