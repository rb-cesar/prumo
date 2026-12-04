# Pedidos: o que se pede ao app

**Status:** vale desde 2026-12-04 (ADR 0007). Substitui o desenho de actions de 2026-11-26 (ADR 0004): cada
pedido agora é um **método de um service**.

## O caminho de um pedido

```
tela → use-<tela>-page → controller → service → repository
```

- As telas pedem pelos controllers. O chat pede pelo `ChatService`, que chama os mesmos services.
- Um pedido que não pode ser atendido (valor zero, sem envelope) lança `ValidationError` ou `NotFoundError`,
  com o motivo. O controller usa `handleError` e entrega `{ ok: false, reason }` à tela, que o traduz em texto.
- Falha inesperada (banco) continua sendo lançada.
- Quem confere o formato é o schema; quem confere o que depende de hoje ou de outros registros é o service.
- **O id vem de quem pede:** repetir o pedido grava o mesmo registro, o que impede o gasto em dobro no
  Confirmar do chat.

## Gasto: `TransactionService`

`createExpense` registra um gasto com a data de hoje (BR-F03). Recebe o valor **em centavos** (ler "15,00" é
papel de quem pede) e recusa envelope que não existe.

`createExpenses` grava vários de uma vez: confere **todos** antes e grava todos ou nenhum. É por ele que o
Confirmar do chat grava os gastos; a IA não o pede.

## Tarefa: `TaskService`

`createTask` cria uma tarefa (sem prioridade informada, usa a média). Recebe o título, o prazo ou `null`, o
horário (`dueTime`, `HH:MM` em 24 horas, só junto de um prazo), o dinheiro ou `null` (valor em centavos, a
pagar ou a receber) e o lugar: `cycle` ou `backlog`. Qual é o ciclo atual quem descobre é o service, pelo
relógio. Com `done`, a tarefa nasce concluída hoje, no ciclo atual. Ele **ainda não confere se o envelope
informado existe**, como o gasto faz: hoje a tarefa sempre vai sem envelope.

`createTasks` confere todas antes de gravar qualquer uma. `pullToCycle`, `moveToBacklog` e `remove` completam
o service.

Mudar de etapa é do `TaskStageChangeService` (`change`): reabrir uma concluída **remove o lançamento** que ela
gerou; concluir uma com valor lança no financeiro **só quando quem pede manda** (`posting`). A tarefa e o
lançamento são conferidos antes de qualquer gravação. A IA não o pede.

## O chat: `ChatService`

| Método | O que faz |
|---|---|
| `ask` | manda a frase ao motor, confere o rascunho e guarda o pedido no histórico |
| `receive` | junta a resposta ao plano em conferência |
| `confirm` | grava só os cartões marcados: os gastos e depois as tarefas |
| `cancel` | não grava nada; o histórico anota como os cartões estavam |

Gastos e tarefas são conferidos por inteiro antes de gravar, mas são duas gravações: só uma falha de banco no
meio deixaria um grupo gravado sem o outro.

## Catálogo

O catálogo descreve cada pedido **para quem vai fazê-lo**, no caso a IA. São dados comuns, que o app consegue
ler: `schemas/<assunto>-catalog.schema.ts`, no formato de `schemas/_catalog.base.ts`. Cada item diz o **nome**
(o do método no service), **para que serve**, o **comportamento** (`card`, que espera a confirmação, ou
`background`) e os **dados que a IA informa**: tipo, descrição, se é obrigatório e, nas escolhas, as opções.

- **Obrigatório** quer dizer necessário para confirmar: a IA pode deixar vazio, e o cartão pede.
- Os dados não são os mesmos do método. A IA diz o valor em reais e o nome do envelope; o app converte para
  centavos, acha o `envelopeId` e gera o `id`.
- **Nem todo método entra.**
- O teste de cada service confere se tudo o que o catálogo oferece ele sabe fazer.
- **O título da tarefa vem da IA** (um título curto no infinitivo, no campo `description` do modelo); se vier
  vazio, vale o texto do pedido. No prazo, a IA diz só números: quantos dias a partir de hoje (`days`: 0 é
  hoje, 1 é amanhã, -1 é ontem) e a hora (`time`). Quem calcula a data e decide o lugar é o app
  (`DueMomentService`): dentro do ciclo atual, a tarefa vai para o ciclo; sem prazo ou fora dele, para o
  backlog. A IA não devolve o lugar.
- **O que a pessoa já fez ou já recebeu** ("joguei LOL ontem", "vendi a bancada por 950") também é
  `createTask`, com `done` verdadeiro, e `days` é o dia em que aconteceu. Gasto já feito continua sendo
  `createExpense`.

Hoje o catálogo tem o gasto e a tarefa. **A IA ainda não gera a partir dele:** as instruções e o formato do
modelo treinado são escritos à mão em `infra/chat-engines/`.

## Ainda não existe

Eventos, ligação do catálogo com a IA (os nomes terão de ser únicos entre os catálogos) e gravação de gastos e
tarefas em modo tudo ou nada.
