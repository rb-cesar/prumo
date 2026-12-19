# 0009 — Componente com hook próprio

- **Data:** 2026-12-06
- **Status:** aceita. Substitui, nos ADRs 0007 e 0008, as pastas `views/` e `hooks/` das telas, o "sem `index.ts`" para pastas de componente e o trecho sobre React no lint do front-end; no 0003, as classes de exibição. O `useServicesController()` saiu pelo ADR 0010. O ADR 0011 acrescenta os níveis de `app/components/`, o Compound Component e os arquivos `.mapper.ts`, com cada tela que passa para a API.
- **Referências:** ADR 0007; ADR 0008; `doc/standards/PADRAO-FRONTEND.md` §6 e §12; `doc/standards/PADRAO-NUCLEO.md` §3.6

## Contexto

Para entender uma tela era preciso abrir a página, o hook, os arquivos de `views/` e os componentes, em pastas
diferentes. O dono do produto quer simplificar o front-end: o que um pedaço da tela mostra e faz fica junto
dele. Os controllers não mudam.

## Decisão

```
app/pages/<tela>/
  <tela>-page.tsx          desenha a tela
  use-<tela>-page.ts       o estado da tela
  components/
    <peca>.tsx             só desenha
    <peca>/                tem lógica
      <peca>.tsx           desenha
      use-<peca>.ts        estado, formulário e ações
      <conceito>.ts        funções que preparam o que aparece
      index.ts             só reexporta
```

A pasta de uma peça tem o hook, o arquivo de funções, ou os dois. `app/components/` segue a mesma regra.
`app/shared/` guarda funções usadas por mais de uma tela.

### Quando a peça vira pasta

- Tem estado de formulário, gravação ou conta: vira pasta.
- Só desenha, ou só liga e desliga uma coisa (abrir campos, pedir confirmação): fica num arquivo.
- Estado de uma peça fica no hook dela. Estado que duas ou mais usam fica no hook da página.

### O que os hooks devolvem

- Página: `{ state, view, controls, actions }`, e `completion` onde se conclui tarefa. Parte que a tela não usa
  não aparece. `state.status` é `loading | error | ready`, e `view` é `null` fora de `ready`, no lugar da união
  do §6.6. Qual folha está aberta é estado da página.
- Peça: `{ view, actions }`.
- Os hooks pegam os services com `useServicesController()`; ninguém os passa como parâmetro.

### Funções no lugar das classes de exibição

Preparar o que aparece é função solta, em quem usa. Se o hook passar de umas 300 linhas, ou a conta for de uma
peça, ela vai para um arquivo com o nome do conceito na pasta da peça. As classes de `services/`, `helpers/` e
`infra/` não mudam.

### Importações

- `@/` aponta para `src/`. Dentro de `app/`, usa-se `@/` para fora da pasta e `./` para o vizinho.
- Quem está fora importa a pasta da peça (`@/app/pages/<tela>/components/<peca>`). Dentro da pasta, os
  arquivos se importam por `./`, nunca pelo `index.ts`.
- `index.ts` só reexporta, e só existe em pasta de peça. `controllers/`, `services/`, `repositories/` e
  `schemas/` continuam sem ele.

### O que o lint barra

React fica fora de `app/shared/` e dos `.ts` das telas que não são hooks (`use-*.ts`), além das camadas do
ADR 0007.

## Consequências

- Deixam de existir `app/pages/<tela>/views/` e `app/pages/<tela>/hooks/`.
- Os testes de uma peça ficam na pasta dela.
- O comportamento das telas, o banco e o texto enviado ao modelo não mudam.
- ADRs anteriores e o diário citam os caminhos da época.
