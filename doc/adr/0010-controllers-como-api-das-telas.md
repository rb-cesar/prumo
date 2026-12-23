# 0010 — Os controllers são a API das telas

- **Data:** 2026-12-08
- **Status:** substituída pelo ADR 0011: no app, `controllers/` virou `queries/`, e services e repositories passaram
  para a API. Continua valendo a ideia: a tela informa a escolha e recebe o resultado pronto, sem fazer contas. O
  texto abaixo é o desenho de antes, guardado como histórico.
- **Referências:** ADR 0007; ADR 0009; `doc/standards/PADRAO-FRONTEND.md` §6.10

## Contexto

As telas conheciam o lado de dentro do app: pegavam os services por um hook genérico, repassavam-nos aos
controllers e faziam contas com outros services. O dono do produto quer que o front-end converse com os
controllers como com uma API, sem saber o que há por dentro.

O cenário desta decisão: um banco só, uma implementação de cada service, nada que mude com o app aberto e nenhum
dado compartilhado entre telas fora do que está no banco.

## Decisão

```
app/  →  controllers/  →  services/  →  repositories/  →  infra/database/
schemas/ e helpers/: de todos
```

1. `app/` importa só `controllers/`, `schemas/` e `helpers/`, além dos próprios arquivos e das bibliotecas.
2. A tela não faz contas: informa a escolha (aba, mês, filtro) e recebe o resultado. Os tipos que ela usa saem
   do controller.
3. Um controller por assunto, `use<Assunto>Controller`, com o que se lê e o que se faz nele. Exceções são
   permitidas.
4. No cenário atual, cada service tem valores padrão para as dependências, e cada controller cria o service que
   usa. Isso não proíbe um contexto que reúna informações nem uma parte que receba tudo por argumento, quando um
   caso pedir.
5. O banco é um só (`infra/database/app-database.ts`), aberto no primeiro uso.

### Testes

- O apoio dos testes fica em `src/tests/`. Os testes continuam ao lado do código.
- Teste de service entrega as dependências pelo construtor.
- Teste de tela usa um SQLite em memória e um motor de chat de mentira: `src/tests/setup.ts` troca o banco do
  app e a fábrica do motor com `vi.mock`.

## Consequências

- Saíram o contexto dos services, `useServicesController` e a lista de services do `main.tsx`.
- Os testes de regra que estavam junto das telas passaram para `services/`.
- O banco guardado, o comportamento das telas e o texto enviado ao modelo não mudam.
