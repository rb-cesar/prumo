# Prumo

App mobile único de tarefas e finanças pessoais (React + Vite + Capacitor + SQLite), em monorepo: o app fica em
`apps/mobile/`. **Está ganhando um back-end, em etapas:** `doc/adr/0011-back-end-e-monorepo.md`. Um assunto que ainda não
passou para a API segue o resumo abaixo; o que passou, e toda peça nova da API, segue o ADR 0011.
Decisões de stack: `doc/adr/0001-stack-e-estrutura.md`. Arquitetura em camadas: `doc/adr/0007-arquitetura-em-camadas.md`; pastas do front-end: `doc/adr/0008-front-end-em-app.md`; telas e componentes: `doc/adr/0009-componentes-com-hook-proprio.md`; o que a tela pode importar: `doc/adr/0010-controllers-como-api-das-telas.md`. Protótipo visual: `prumo.html` (110 KB, ~30 mil tokens): **não abra, nem em parte, a menos que o dono peça.** Se pedir, leia só o trecho da tela em questão. A regra vale só para este arquivo local, não para o artefato publicado.
Valem também as regras do `CLAUDE.md` global (estrutura por pressão, regra pura, testes).

## Padrão de desenvolvimento

- O padrão **deste projeto** é a cópia em `doc/standards/`: entrada `README.md`, e valem
  `PADRAO-NUCLEO.md` e `PADRAO-FRONTEND.md`. **Não leia `C:\Dev` nem `D:\Dev`.**
- Não há `PADRAO-BACKEND.md`: a API segue o ADR 0011. Citações a §3.1–§3.5 e §4 apontam para ele: ignore, o texto
  local basta.
- Divergir da cópia é decisão registrada num ADR em `doc/adr/`. O ADR registra a decisão; **não precisa
  justificar por que ela difere do padrão**.
- A fatia 0 (fundação) foi aprovada em 2026-11-15. O andamento está nas issues e nos milestones do GitHub (`rb-cesar/prumo`).

### Quando consultar

- **Peça no molde: não consulte.** Siga o código existente e o resumo abaixo.
- **Peça fora do molde, dúvida de onde algo fica, ou revisão final (§10.2 do núcleo): consulte só a seção
  necessária** (tabela "tarefa → seções" da entrada). Seção já lida na sessão não se lê de novo.
- **Onde cada peça fica:** `doc/adr/0007-arquitetura-em-camadas.md`, `doc/adr/0008-front-end-em-app.md`,
  `doc/adr/0009-componentes-com-hook-proprio.md` e `doc/adr/0010-controllers-como-api-das-telas.md` (valem no
  lugar da árvore do §11.3).
- **Peça** = arquivo ou pasta com papel próprio (página, hook, schema, service, controller, repository,
  arquivo de funções de exibição, componente, adaptador de `infra/`, migração). **No molde** = existe no projeto uma
  peça do mesmo tipo que dá para abrir e copiar (outra página como `app/pages/tasks/`, outro service como
  `services/task.service.ts`, outro repository como `repositories/task.repository.ts`, um campo novo, um teste
  no formato dos vizinhos).
- **Fora do molde** = o primeiro de um tipo (primeiro adaptador de `infra/`, primeira migração, tipo que o resumo não cobre) ou uma peça que precisa fugir do formato (arquivo de regra acima
  de ~300 linhas).
- **Antes de existir uma tela de exemplo** (fatia 1 pronta), tudo é fora do molde: o padrão é a referência.
- **Na dúvida, trate como fora do molde** e leia só a seção daquela peça.

### Resumo do dia a dia

Resumo; se divergir de `doc/standards/`, vale a cópia, **menos no que os ADRs 0007 a 0011 mudaram**. Entre
parênteses, a seção do porquê. Os caminhos partem de `apps/mobile/src/`.

- **Comandos, na raiz:** `pnpm dev`, `pnpm check` (lint, tipos e testes) e `pnpm build`. Os do Capacitor rodam em
  `apps/mobile`. Os da API começam com `pnpm api:` (README); os testes dela precisam do Docker ligado.

- **Metas já passou para a API e é o molde dos próximos assuntos** (ADR 0011). Na API: `routes/`, `controllers/`,
  `services/`, `repositories/`, `models/` (a tabela) e `mappers/` de `goal`. No app: `queries/goal.queries.ts`, `pages/goals/` com os
  `.mapper.ts` (um objeto exportado só) e as peças em `components/atoms`, `molecules` e `organisms`. Os pedidos e as
  respostas ficam em `packages/shared/src/schemas/`. Nos testes de tela, a API é a `tests/fake-api.ts`.
  **O resto deste resumo vale para os assuntos que ainda não passaram.**
- **Camadas:** tela → hook da página ou do componente → controller → service → repository → `infra/database/`.
  `app/` importa só `queries/`, `stores/`, `controllers/`, `schemas/` e `helpers/`: a tela não faz contas, informa a escolha e recebe o
  resultado, e os tipos que usa saem do controller. O lint barra o resto (ADR 0010).
- O front-end fica em `app/`; `controllers/` e as outras camadas ficam fora dele.
- Em `app/pages/<tela>/`: `<tela>-page.tsx` só desenha; `use-<tela>-page.ts`, ao lado, cuida do estado da tela e
  devolve `{ state, view, controls, actions }`; `components/` é da tela. Não há `views/` nem `hooks/`.
- **Componente com lógica é uma pasta** (`nome.tsx`, `use-nome.ts` que devolve `{ view, actions }`, e/ou
  `<conceito>.ts` com funções, e `index.ts` que só reexporta); o que só desenha é um arquivo. Importa-se com
  `@/` para fora da pasta e `./` para o vizinho.
- **Regras de negócio em `services/`** (`<responsabilidade>.service.ts`): classes sem estado, que herdam de
  `ServiceBase` e recebem as dependências pelo construtor, com valores padrão. **Só os services gravam**.
- **Dados em `schemas/`** (Zod): o formato, o que se confere olhando só o registro e a linha do banco. O
  registro é dado simples; o comportamento fica no service.
- **`controllers/`** são a API das telas, um por assunto (`use<Assunto>Controller`), com hooks do TanStack Query:
  **todo hook termina em `Controller`**, cada arquivo cria o service que usa, as chaves das consultas ficam
  neles, e `handleError` transforma o pedido recusado em `{ ok: false, reason }`.
- **`repositories/`** (`<dado>.repository.ts`): o tipo `XRepository` e as classes `SqliteXRepository` e
  `InMemoryXRepository`; nunca há SQL fora deles (§6.7).
- Sem subpastas em `controllers/`, `services/`, `repositories/` e `schemas/`; o nome do arquivo diz a camada.
- Exibição em funções, junto de quem usa. Peça usada por mais de uma tela vai para `app/components/` (com
  React) ou `app/shared/` (sem React); página nunca importa de outra página (§6.3).
- `helpers/` não conhece camada nenhuma; dinheiro, datas e ids vêm de `@prumo/shared/helpers/`. Na `infra/` (`database/`, `chat-engines/`), o que tem comportamento é
  classe. O que a IA pode pedir está nos `<assunto>-catalog.schema.ts` (`doc/design/pedidos.md`).
- Apoio dos testes em `tests/`: o banco e o motor do chat de mentira já entram pelo `setup.ts` (ADR 0010).
- `index.ts` só em pasta de componente. Tipo mora ao lado de quem o produz, com `import type` (§6.8, §6.9).
- `state.status` é `loading | error | ready`, e `view` só existe em `ready` (ADR 0009).
- Dinheiro em centavos (`amountInCents`), datas `AAAA-MM-DD`, ids gerados no aparelho, `updatedAt` e
  `deletedAt` em todo registro (§12.4).

## Regras de negócio

- `doc/business-rules/` é do dono do produto. **Não leia, liste nem busque nessa pasta por conta própria:
  só entre nela quando ele pedir** (ou apontar um arquivo). Só crie ou altere um arquivo ali se ele pedir.
- Se faltar a regra de negócio para o que está implementando, ou ela for ambígua, **pergunte a ele**;
  não vá procurar na pasta e não invente a regra.
