# 0009 — Componente com hook próprio

- **Data:** 2026-12-06
- **Status:** aceita; atualizada em 2026-12-22 para o ADR 0011, que acrescenta os níveis de `app/components/`, o
  Compound Component e os arquivos `.mapper.ts`.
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
      <peca>.mapper.ts     prepara o que aparece
      index.ts             só reexporta
```

A pasta de uma peça tem o hook, o mapper, ou os dois. `app/components/` segue a mesma regra.
`app/shared/` guarda funções usadas por mais de uma tela.

### Quando a peça vira pasta

- Tem estado de formulário, gravação ou mapper: vira pasta.
- Só desenha, ou só liga e desliga uma coisa (abrir campos, pedir confirmação): fica num arquivo.
- Estado de uma peça fica no hook dela. Estado que duas ou mais usam fica no hook da página.

### O que os hooks devolvem

- Página: `{ state, view, controls, actions }`, e `question` onde se conclui tarefa. Parte que a tela não usa
  não aparece. `state.status` é `loading | error | ready`, e `view` é `null` fora de `ready`, no lugar da união
  do §6.6. Qual folha está aberta é estado da página.
- Peça: `{ view, actions }`.
- Os hooks leem e gravam pelas `queries/`.

### Preparar o que aparece

Fica no `<peca>.mapper.ts`, ao lado de quem usa, com um só objeto exportado (ADR 0011). Regra e conta são da API.

### Importações

- `@/` aponta para `src/`. Dentro de `app/`, usa-se `@/` para fora da pasta e `./` para o vizinho.
- Quem está fora importa a pasta da peça (`@/app/pages/<tela>/components/<peca>`). Dentro da pasta, os
  arquivos se importam por `./`, nunca pelo `index.ts`.
- `index.ts` só reexporta, e só existe em pasta de peça.

### O que o lint barra

O que diz o ADR 0008.

## Consequências

- Deixam de existir `app/pages/<tela>/views/` e `app/pages/<tela>/hooks/`.
- Os testes de uma peça ficam na pasta dela.
- ADRs anteriores e o diário citam os caminhos da época.
