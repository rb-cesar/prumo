# Actions: como funcionam

**Status: aprovado pelo dono do produto e implementado em 2026-11-26.** Base: ADR 0004. O que vale é o
código em `src/actions/`.

## A ideia

Uma **action** é um pedido com nome e parâmetros: tem **um** executor, devolve um resultado e pode ser
recusada. As telas pedem hoje; o chat vai pedir depois. (Um **evento** é o aviso de que algo aconteceu;
ainda não há nenhum no app.)

As actions são agrupadas por assunto. **Cada grupo é uma classe que herda de `ActionGroup`**, com o seu
mapa de tipos, e todos têm a mesma estrutura: `register`, `run` e `has`. Cada action é um método do grupo.
Chame sempre pelo objeto (`grupo.run(...)`): separar o método dele perde o `this`.

```
actions/
  action-group.ts         a classe ActionGroup, o mecanismo, com o teste ao lado
  action-catalog.ts       o formato do catálogo
  app-actions.ts          monta e reúne os grupos, sem misturá-los
  finance/
    finance-actions.ts    FinanceActions: mapa de tipos, executores e cadastro, com o teste ao lado
    finance-catalog.ts    o que a IA pode pedir de finanças, com o teste ao lado
  tasks/
    task-actions.ts       TaskActions: o grupo de tarefas, com o teste ao lado
    task-catalog.ts       o que a IA pode pedir de tarefas, com o teste ao lado
```

## O caminho de um pedido

1. **Mapa** (`finance-actions.ts`): diz os parâmetros, o resultado e os motivos de recusa de cada nome.
2. **Cadastro**, no construtor do grupo:
   `this.register("createExpense", (parameters) => this.createExpense(parameters))`.
3. **Montagem** (`app-actions.ts`): `createAppActions(deps)` devolve `{ finance, tasks }`. É chamada uma vez,
   no `main.tsx`, e vai junto dos serviços. As actions e as telas recebem os mesmos repositórios. Os testes
   chamam com dados falsos.
4. **Pedido**: `actions.finance.run("createExpense", parâmetros)`.
5. **Resposta**: `{ ok: true, output }` ou `{ ok: false, reason }`.

## Regras do mecanismo

| Situação | O que acontece |
|---|---|
| Regra recusa o pedido (valor zero, sem envelope) | resultado `ok: false` com o motivo |
| Falha inesperada (banco) | erro lançado |
| Cadastrar o mesmo nome duas vezes | erro, na hora do cadastro |
| Chamar action sem executor | erro |
| Nome de outro grupo ou parâmetro errado | não compila |
| Esquecer de cadastrar um executor | compila; **o teste do grupo falha** |

Para o último caso, cada grupo tem uma lista de nomes (`financeActionNames`, `taskActionNames`) que o
compilador obriga a estar completa, e um teste confere se cada nome tem executor.

## Como acrescentar uma action

1. Declare o tipo dela (parâmetros, resultado, motivos) e a linha no mapa do grupo.
2. Acrescente o nome na lista de nomes (o compilador cobra).
3. Escreva os testes do executor e depois o método que executa.
4. Cadastre no construtor do grupo.

**Grupo novo:** uma pasta `actions/<assunto>/`, com `<assunto>-actions.ts` na mesma forma e o teste dele,
e uma linha em `app-actions.ts`. **Grupo grande** (perto de 300 linhas): dentro da pasta, o cadastro fica
num arquivo e os executores em outros. As actions usam as regras de domínio e os repositórios; o domínio
não conhece as actions.

## A primeira: `createExpense`

Registra um gasto com a data de hoje (BR-F03). Recebe o valor **em centavos** (ler "15,00" é papel de quem
pede). O **id vem de quem pede**: repetir o pedido grava o mesmo registro, o que vai impedir o gasto em
dobro no Confirmar do chat. Recusa envelope que não existe, regra nova (na tela é uma lista; a IA pode
errar). A **receita** ainda é criada no hook da tela de Finanças.

## Tarefas: `createTask`

Cria uma tarefa, pelas regras da classe `Task` (sem prioridade informada, usa a média). Recebe o título, o
prazo ou `null`, o horário do dia (`dueTime`, `HH:MM` em 24 horas, opcional e só junto de um prazo), o dinheiro
ou `null` (valor **em centavos**, a pagar ou a receber) e o lugar: `cycle` ou `backlog`. **Qual é o ciclo
atual** quem descobre é a action, pelo relógio. O **id vem de quem pede**, como no gasto.

A action devolve como recusa o que a `Task` recusa, como título vazio, prazo que não existe, horário inválido
ou horário sem prazo. Ela **ainda não confere se o envelope informado existe**, como o gasto faz: hoje a tela
sempre envia a tarefa sem envelope.

A tela de Tarefas cria por ela e continua lendo o texto do valor. **Concluir, mover e excluir** ainda
gravam direto no repositório.

## Catálogo

O catálogo descreve cada action **para quem vai pedi-la**, no caso a IA. Os tipos do mapa somem quando o app
roda; o catálogo são dados comuns, que o app consegue ler. Cada item diz o **nome**, **para que serve**, o
**comportamento** (`card`, que espera a confirmação, ou `background`) e os **dados que a IA informa**: tipo,
descrição, se é obrigatório e, nas escolhas, as opções: uma lista fixa ou dados da pessoa, como os envelopes.

- **Obrigatório** quer dizer necessário para confirmar: a IA pode deixar vazio, e o cartão pede.
- Os dados não são os mesmos do executor. A IA diz o valor em reais e o nome do envelope; o app converte para
  centavos, acha o `envelopeId` e gera o `id`.
- **Nem toda action entra.** `createExpenses` é como o app grava os gastos confirmados, e a IA não a pede.
- O teste do catálogo confere se tudo o que ele oferece tem executor.
- **O título da tarefa não é um dado da IA:** é o próprio texto do pedido. No prazo, a IA só copia o
  trecho (`dueText`), como "amanhã", e quem calcula a data é o app. Valor e sentido (`amount`, `direction`)
  são opcionais; o ciclo ou o backlog ainda será decidido quando o chat criar tarefas.

Hoje o catálogo tem o gasto e a tarefa, e **a IA ainda não o usa**: o chat segue com as instruções e o
formato escritos à mão em `infra/`.

## Ainda não existe

Emissor de eventos, ligação do catálogo com a IA (os nomes terão de ser únicos entre os grupos) e gravação de
várias actions em modo tudo ou nada.
