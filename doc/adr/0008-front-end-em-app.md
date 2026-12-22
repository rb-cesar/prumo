# 0008 — O front-end em `src/app/`

- **Data:** 2026-12-04
- **Status:** aceita; atualizada em 2026-12-22 para o ADR 0011.
- **Referências:** ADR 0007; `doc/standards/PADRAO-FRONTEND.md` §6.3 e §12

## Contexto

O dono do produto quer as telas e os recursos parecidos juntos, numa pasta do front-end.

## Decisão

```
apps/mobile/src/
  main.tsx              liga o app
  app/                  o front-end
    app.tsx
    routes/             qual endereço abre cada tela
    pages/<tela>/       as telas (ADR 0009)
    components/         peças visuais de várias telas: atoms/, molecules/ e organisms/
    shared/             exibição usada por várias telas, sem React
    styles/             a aparência do app
  queries/              <assunto>.queries.ts: os hooks que chamam a API
  stores/               a chave de acesso e o chat (Zustand)
  helpers/              ferramentas de uso geral
  infra/                o cliente da API e o armazenamento da chave
  tests/                o apoio dos testes
```

| A peça serve a | Onde fica |
|---|---|
| uma tela só | `app/pages/<tela>/` |
| várias telas e usa React | `app/components/` |
| várias telas e não usa React | `app/shared/` |

- `queries/` e `stores/` ficam fora de `app/`.
- Peça nasce na tela e sai dela quando outra precisar. Uma tela não importa de outra.

### O que o lint barra

`app/` não importa `infra/` nem a API. `app/shared/` e os `.ts` das telas que não são hooks (`use-*.ts`) não importam
React. `queries/` e `stores/` não importam `app/`.

## Consequências

- Contas e regras são da API (ADR 0011).
- ADRs anteriores e o diário citam os caminhos da época.
