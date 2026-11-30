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
  app-actions.ts          monta e reúne os grupos, sem misturá-los
  finance/
    finance-actions.ts    FinanceActions: mapa de tipos, executores e cadastro, com o teste ao lado
```

## O caminho de um pedido

1. **Mapa** (`finance-actions.ts`): diz os parâmetros, o resultado e os motivos de recusa de cada nome.
2. **Cadastro**, no construtor do grupo:
   `this.register("createExpense", (parameters) => this.createExpense(parameters))`.
3. **Montagem** (`app-actions.ts`): `createAppActions(deps)` devolve `{ finance }`. É chamada uma vez, no
   `main.tsx`, e vai junto dos serviços. Os testes chamam com dados falsos.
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

Para o último caso, cada grupo tem uma lista de nomes (`financeActionNames`) que o compilador obriga a
estar completa, e um teste confere se cada nome tem executor.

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

## Ainda não existe

Emissor de eventos, catálogo das actions para a IA (os nomes terão de ser únicos entre os grupos) e
gravação de várias actions em modo tudo ou nada.
