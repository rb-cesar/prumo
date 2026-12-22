# Pedidos: o que se pede ao app

**Status:** vale desde o ADR 0011: os pedidos são atendidos pela API, e tela e chat chegam ao mesmo service.

## O caminho de um pedido

```
tela → queries → API: rota → controller → service → repository
```

- As telas do app pedem pelas `queries/`. O chat pede por `/chat/*`, e o `ChatService` chama os mesmos services.
- Um pedido que não pode ser atendido lança `ValidationError` ou `NotFoundError`, com o motivo. A API responde
  422 ou 404 com `{ reason }`, e a tela o traduz em texto.
- Quem confere o formato é o schema; quem confere o que depende de hoje ou de outros registros é o service.
- **O id vem de quem pede:** repetir o pedido grava o mesmo registro, o que impede o gasto em dobro no
  Confirmar do chat.

## Gasto: `TransactionService`

`create` registra um lançamento com a data de hoje (BR-F03). Recebe o valor **em centavos** (ler "15,00" é
papel de quem pede) e recusa envelope que não existe.

## Tarefa: `TaskService`

`create` cria uma tarefa. Recebe o título, o prazo ou `null`, o horário (`dueTime`, `HH:MM` em 24 horas, só
junto de um prazo), o dinheiro ou `null` (valor em centavos, a pagar ou a receber) e o lugar: `cycle` ou
`backlog`. Qual é o ciclo atual quem descobre é o service, pelo relógio. Com `done`, a tarefa nasce concluída
hoje, no ciclo atual. `place` puxa para o ciclo ou manda para o backlog, e `remove` apaga.

Mudar de etapa é do `TaskStageChangeService` (`change`): reabrir uma concluída **remove o lançamento** que ela
gerou; concluir uma com valor lança no financeiro **só quando quem pede manda** (`posting`). A IA não o pede.

## O chat: `ChatService`

| Método | O que faz |
|---|---|
| `send` | manda a frase ao motor, confere o rascunho, guarda o pedido no histórico e junta ao plano |
| `check` | refaz os avisos do plano com o que há hoje nas finanças |
| `change` | ajusta ou desmarca um cartão |
| `confirm` | grava só os cartões marcados: os gastos e depois as tarefas |
| `cancel` | não grava nada; o histórico anota como os cartões estavam |

O plano em conferência fica no app e vai em cada pedido. O `confirm` grava um registro por vez: uma falha do
banco no meio deixa parte gravada, e confirmar de novo não duplica.

## Catálogo

O catálogo descreve cada pedido **para quem vai fazê-lo**, no caso a IA. São dados comuns, em
`apps/api/src/infra/chat-engines/`: `<assunto>-catalog.ts`, no formato de `action-catalog.ts`. Cada item diz o
**nome** (a ação do rascunho), **para que serve**, o **comportamento** (`card`, que espera a confirmação, ou
`background`) e os **dados que a IA informa**: tipo, descrição, se é obrigatório e, nas escolhas, as opções.

- **Obrigatório** quer dizer necessário para confirmar: a IA pode deixar vazio, e o cartão pede.
- Os dados não são os mesmos do service. A IA diz o valor em reais e o nome do envelope; a API converte para
  centavos, acha o `envelopeId` e usa o id do cartão.
- **Nem todo pedido entra.**
- O tipo do catálogo só aceita nomes que o rascunho conhece.
- **O título da tarefa vem da IA** (um título curto no infinitivo, no campo `description` do modelo); se vier
  vazio, vale o texto do pedido. No prazo, a IA diz só números: quantos dias a partir de hoje (`days`: 0 é
  hoje, 1 é amanhã, -1 é ontem) e a hora (`time`). Quem calcula a data e decide o lugar é a API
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
