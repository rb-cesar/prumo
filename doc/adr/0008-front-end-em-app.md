# 0008 — O front-end em `src/app/`

- **Data:** 2026-12-04
- **Status:** aceita. Substitui, no ADR 0007, os lugares das telas, das rotas, dos estilos e do que várias telas usam. O que há dentro de cada tela é do ADR 0009. Pelo ADR 0011, `src/` fica em `apps/mobile/`.
- **Referências:** ADR 0007; `doc/standards/PADRAO-FRONTEND.md` §6.3 e §12

## Contexto

O dono do produto quer as telas e os recursos parecidos juntos, numa pasta do front-end.

## Decisão

```
src/
  main.tsx              liga o mundo real: banco, repositories e services
  app/                  o front-end
    app.tsx             o app
    routes/             qual endereço abre cada tela
    pages/
      <tela>/
        <tela>-page.tsx   desenha a tela
        components/       pedaços visuais da tela
        views/            prepara o que a tela mostra
        hooks/            use-<tela>-page.ts, o estado da tela
    components/         peças visuais usadas por mais de uma tela
    shared/             preparação usada por mais de uma tela, sem React
    styles/             a aparência do app
  controllers/
  services/
  repositories/
  schemas/
  helpers/
  infra/
```

| A peça serve a | Onde fica |
|---|---|
| uma tela só | `app/pages/<tela>/` |
| várias telas e usa React | `app/components/` |
| várias telas e não usa React | `app/shared/` |

- `controllers/` fica fora de `app/`: é uma camada, na mesma fila de `services/` e `repositories/`.
- `main.tsx` fica na raiz de `src/`.
- Peça nasce na tela e sai dela quando outra precisar. Uma tela não importa de outra.

### O que o lint barra

React fica fora de `app/pages/<tela>/views/`, `app/shared/`, `services/`, `repositories/`, `schemas/` e
`helpers/`. E as importações contra a direção: `services/` não importa controllers nem `app/`; `repositories/`,
nem services; `schemas/` só usa `helpers/`; `helpers/` não conhece camada nenhuma.

## Consequências

- Deixam de existir `src/pages/`, `src/routes/` e `src/styles/`.
- As camadas do ADR 0007 não mudam. O comportamento das telas, o banco e o texto enviado ao modelo também não.
- ADRs anteriores e o diário citam os caminhos da época.
