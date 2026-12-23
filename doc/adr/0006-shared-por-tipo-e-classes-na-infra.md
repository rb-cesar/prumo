# 0006 — `shared/` por tipo e classes na `infra/`

- **Data:** 2026-12-03
- **Status:** substituída pelo ADR 0007, que o ADR 0011 mudou depois. Continua valendo a regra de classes na `infra/`.
- **Referências:** ADR 0003; ADR 0005; `doc/standards/PADRAO-FRONTEND.md` §6.3 e §12.3

## Decisão

```
src/
  app/                  a moldura do app: o componente raiz, a barra de abas e o menu
  shared/
    components/         componentes usados por várias telas
    views/              preparação do que aparece, usada por várias telas
    hooks/              hooks usados por várias telas
    queries/            leituras que várias telas fazem do mesmo jeito
    services.tsx, ids.ts, iso-date.ts, day-labels.ts     a base de tudo
  infra/
    database/           o banco do aparelho, o do navegador, o dos testes e as migrações
    chat/               o contrato do motor do chat e os motores
    clock.ts, system-clock.ts, fixed-clock.ts
```

| Pergunta | Onde fica |
|---|---|
| Várias telas desenham o mesmo pedaço? | `shared/components/` |
| Várias telas preparam o mesmo texto ou formato? | `shared/views/`, TypeScript sem React |
| Várias telas controlam o mesmo comportamento? | `shared/hooks/` |
| Várias telas leem os mesmos dados do mesmo jeito? | `shared/queries/` |
| Continuaria valendo sem a tela? | `src/domain/<área>/`, como no ADR 0005 |

- **`shared/` não guarda regra.** O hook e a consulta chamam o `domain/` e gravam pelas actions ou pelos
  repositórios.
- **O lint barra React em `shared/views/`**, como em `domain/` e nas `views/` das telas.
- **Na `infra/`, o que tem comportamento é classe**, uma por conceito e um arquivo por classe. Os contratos
  (`Clock`, `SqlDatabase`, `PlanDrafter`, `LanguageModelEngine`) continuam sendo tipos, que dizem o que a
  classe precisa ter. Continua função ou constante o que não guarda estado e só escolhe ou confere
  (`openDeviceDatabase`, `parsePlanDraft`, `formatLocalDate`, `bundledMigrations`).
- **Os repositórios não mudam:** seguem o formato do ADR 0005.

## Consequências

- Dentro de cada pasta de `shared/` não há subpasta por assunto enquanto os arquivos couberem à vista.
- O texto enviado ao modelo treinado não muda com a reorganização: mudar uma letra pediria um treino novo.
- ADRs anteriores e o diário citam os caminhos da época.
