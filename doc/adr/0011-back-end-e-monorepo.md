# 0011 — Back-end próprio, em monorepo

- **Data:** 2026-12-19
- **Status:** aceita pelo dono do produto em 2026-12-19. É construída em etapas: até um assunto passar para a API, ele segue os ADRs anteriores
- **O que muda nos outros ADRs:**
  - 0001: sai o "sem backend" e o SQLite no aparelho; o app passa a precisar de internet;
  - 0004: o modelo sai do celular e vira um serviço;
  - 0007: as camadas passam para a API, e entram as rotas e os mappers;
  - 0008: o front-end continua em `app/`, agora dentro de `apps/mobile/src/`;
  - 0009: `app/components/` ganha três níveis, algumas peças viram Compound Component, e as funções
    de exibição passam para arquivos `.mapper.ts`;
  - 0010: no app, `controllers/` vira `queries/`; na API, os construtores não têm valores padrão.
- **Referências:** ADRs acima; `doc/standards/PADRAO-NUCLEO.md` §2, §5, §8.1 e §8.2

## Contexto

O Prumo roda inteiro no celular. O dono do produto quer separar front-end e back-end, com uma API e hospedagem.
Só ele usa o app, não quer pagar hospedagem e usa o projeto também para aprender. O visual das telas vai mudar,
mas não nesta etapa.

## Decisão

```
tela → query ══ internet ══ rota → controller → service → repository → Supabase
                                                    ↓          ↕
                                                   IA        mapper
```

1. **O repositório é o mesmo e vira monorepo**, com pnpm: o app, a API, o serviço da IA e um pacote compartilhado.
2. **O dado oficial fica no servidor.** O app precisa de internet e não guarda banco nem regras.
3. **A API usa Hono**, na Arquitetura em Camadas (Controller-Service-Repository).
4. **O banco é o Supabase (Postgres), com SQL puro, sem ORM.**
5. **Só a API fala com o Supabase.** O app nunca.
6. **A IA é um serviço separado**, chamado só pela API e sem acesso ao banco. A primeira publicação sai **sem ela**: o
   chat usa o motor de regras, que depois vira a reserva.
7. **O banco novo começa vazio.** Os dados do celular não são trazidos.
8. **O acesso é por chave única**, sem e-mail nem senha.
9. **O código segue Clean Code e, do SOLID, o S e o D.**

### Estrutura

```
apps/
  mobile/               o app
    android/
    src/
      main.tsx
      app/              telas, componentes, rotas e estilos (ADRs 0008 e 0009)
      queries/          <assunto>.queries.ts: os hooks que chamam a API
      stores/           access.store.ts e chat.store.ts (Zustand)
      infra/            api-client.ts, access-key-storage.ts
      tests/
  api/                  o back-end
    src/
      main.ts           monta as peças e liga o servidor
      app.ts            junta as rotas e diz quais pedem a chave
      routes/           <assunto>.routes.ts
      middlewares/      chave de acesso e erros
      controllers/      <assunto>.controller.ts
      services/         <responsabilidade>.service.ts
      repositories/     <dado>.repository.ts
      models/           <dado>.model.ts: o retrato de cada tabela
      mappers/          <dado>.mapper.ts
      schemas/          só o que o app nunca vê, como a chave guardada
      helpers/          application-error.ts
      infra/            config.ts, database/, chat-engines/, clock.ts, system-clock.ts
      commands/         o que se roda no PC: migrações e chaves de acesso
      tests/
    migrations/         os arquivos .sql, em Postgres
    compose.yaml        o Postgres de desenvolvimento, no Docker
    Dockerfile
  ai/                   a receita do serviço da IA: Dockerfile e README
packages/
  shared/               o que o app e a API usam
    src/
      schemas/          <assunto>.schema.ts
      helpers/          money, iso-date, day-labels, ids
doc/
```

O arquivo do modelo (812 MB) não entra no Git. Os comandos do dia a dia (`pnpm dev`, `pnpm check`, `pnpm build`) rodam na
raiz; os do Capacitor, em `apps/mobile`.

- **A API e o `packages/shared` não têm etapa de build:** o Node 24 roda o TypeScript direto. Por isso os dois importam com
  a extensão (`./clock.ts`) e não usam sintaxe que precise ser convertida.
- O pacote compartilhado se importa pelo arquivo (`@prumo/shared/helpers/money`), sem `index.ts`.

### Quem faz o quê

| Peça | Papel | Não faz |
|---|---|---|
| **Query** (app) | Valida o formulário e chama a API | Contas e regras |
| **Mapper** (app) | Converte a resposta no que a tela mostra, e o formulário no pedido | Contas e regras |
| **Rota** | Diz qual endereço chama qual função | Qualquer lógica |
| **Controller** | Confere o pedido, chama o service e responde | Regra de negócio, acesso ao banco |
| **Service** | Aplica as regras | SQL, conhecer o Hono |
| **Repository** | Lê e grava, com SQL | Regra de negócio |
| **Model** (API) | Representa uma tabela, com os nomes dela (`target_in_cents`) | Regra de negócio |
| **Mapper** (API) | Converte a model no formato do código (`targetInCents`), e o contrário | Regra de negócio, `updated_at` e `deleted_at` |

- **Rota e controller ficam em arquivos separados:** `.post("/tasks", ...taskController.create)`. O `create` é feito
  com o `createHandlers` do Hono, que guarda a conferência e a função.
- **A conferência do pedido** é o `validateRequest(parte, schema)`, em `middlewares/`: a recusa sai como
  `422 { reason }`, com o motivo do primeiro problema. Um JSON quebrado é `400`.
- **Gravar não devolve dados:** responde `201` ou `204`, e o app lê a lista de novo.
- **O id vem do aparelho e não muda ao tentar de novo.** Se a resposta se perder no caminho, repetir o pedido não cria
  outro registro.
- **O endereço é conferido pelo TypeScript:** o app usa o cliente do Hono e importa da API só os tipos das rotas.
- **Os hooks do app terminam em `Queries`** (`useTaskQueries`), e servem também para gravar.

### Dados: schema, model e mapper

- **O schema (Zod) é a validação e gera o tipo** do que entra e do que sai (`Goal`, `GoalListResponse`).
  Fica em `packages/shared` porque valida nos dois lados: no app, para a pessoa ver o erro na hora; na API, porque
  um pedido pode chegar sem passar pelo app.
- **O mapper é uma classe da API**, com `fromDatabase` e `toDatabase`. Só o repository o chama. O saldo inicial é um
  número só e não precisa de mapper.
- **A model é o retrato da tabela:** uma por tabela, em Zod, com os mesmos nomes das colunas. Só o repository e o mapper
  a conhecem.
- **Cada método do mapper converte e confere o resultado:** `fromDatabase` com o `parse` do schema, `toDatabase` com o da
  model. Uma coluna esquecida no SQL é pega na leitura.
- **Um schema só por dado:** a `goalSchema` confere o pedido de criar e o que vem do banco. Regra que depende do dia, como
  o prazo no passado, fica no service.
- O mapper não é só do banco: pode ganhar outras conversões do mesmo dado quando elas aparecerem.
- **O que se confere:** a entrada, pelo schema; a leitura do banco, pelo mapper. A resposta ao app é garantida só
  pelos tipos.
- Não há pastas `dtos/` nem `entities/`.
- O que a IA pode pedir e responder fica em `infra/chat-engines/`, na API.

### Dependências (o D)

- O service recebe pelo construtor o **contrato** do que é externo: repository, IA e relógio. Não importa a versão
  real.
- As peças reais são escolhidas num lugar só, o `main.ts` da API.
- Mapper e service não ganham contrato próprio: não são externos.

### Acesso: chave única

- A chave é um código longo e aleatório, um por aparelho. A pessoa a cola no app uma vez, e ele a guarda no
  armazenamento protegido do Android.
- O banco guarda só o **hash** da chave, na tabela `access_keys`, com o nome do aparelho e a data em que foi cancelada.
  Quem ler o banco não consegue entrar na API.
- O app envia a chave em todo pedido; um middleware confere pelo service e recusa o que não bater.
- A chave é criada por um comando no PC, que a mostra uma única vez. Se for perdida, cancela-se e cria-se outra.
- Nem a chave nem o hash vão para o Git: o repositório é público.
- Cada aparelho tem só uma chave ativa, e o banco garante isso.
- `GET /access` só responde a quem tem a chave certa: é como a tela de acesso confere a que foi colada. Se a chave em uso
  for recusada (`401`), o app a esquece e volta para essa tela.
- No Android, a chave fica cifrada pelo plugin `@aparajita/capacitor-secure-storage`. No navegador, usado só para
  desenvolver, ela fica sem proteção.
- A API aceita pedidos de qualquer origem (CORS): quem protege é a chave, que uma página de outra pessoa não tem.
- **Toda tabela liga o RLS, sem nenhuma permissão.** O Supabase publica as tabelas numa API própria, e isso fecha essa
  porta. Um teste confere todas.

### A API da IA

O serviço da IA é o `llama-server` com o modelo, sem código nosso. A API do Prumo usa dois endereços dele:

| Endereço | Para quê |
|---|---|
| `POST /completion` | Recebe o texto e o formato travado da resposta; devolve o que o modelo escreveu |
| `GET /health` | Diz se o modelo já carregou; serve também para acordar a IA quando o app abre |

- **O que se pede à IA não muda:** a frase, o dia e os nomes dos envelopes. Quem monta o texto do treino, trava o
  formato e confere a resposta é a API do Prumo, em `infra/chat-engines/`.
- **O contrato é o `PlanDrafter`**, que já existe. Três classes o cumprem:
  - `ModelPlanDrafter`, com a IA;
  - `RulesPlanDrafter`, com as regras de texto;
  - `FallbackPlanDrafter`, nova: tenta a IA e usa as regras se ela falhar, demorar demais ou responder fora do formato.
- **A resposta passa a dizer quem a fez** (IA ou regras). Hoje o motor é fixo; com a reserva, ele pode mudar a cada
  frase, e o histórico para o próximo treino precisa do certo.
- **Configuração da API:** `AI_URL`, `AI_API_KEY` e `AI_TIMEOUT_MS`. Sem `AI_URL`, o chat usa só as regras. Ligar a IA é
  preencher essas variáveis, sem mudar código.
- O `llama-server` é aberto com chave (`--api-key`) e recusa quem não a enviar.
- **Sem aviso de consentimento:** a BR-C08 só o pede quando a IA é de outra empresa, e esta é do próprio Prumo.

### A IA como ponte para as ações do app

O dono do produto pretende que a IA faça cada vez mais ações. Cada ação nova tem três partes:

| Parte | Onde | Papel |
|---|---|---|
| Catálogo | API, `infra/chat-engines/` | Diz o que a IA pode pedir e em que formato |
| Mapper da ação | API, `mappers/<assunto>-action.mapper.ts` | Converte a resposta da IA no pedido do service |
| Cartão | App, `pages/chat/components/` | Mostra a ação para conferir, sobre o `PlanCard` |

- **A tela e a IA chegam ao mesmo service.** A regra é escrita uma vez e vale para os dois caminhos.
- Nada é gravado sem a pessoa confirmar (BR-C02).
- O mapper do app não participa: ele só prepara o que a tela mostra.
- Hoje a IA conhece gastos e tarefas. Cada ação nova pede um treino novo do modelo.

### Organização do front-end

```
apps/mobile/src/app/
  app.tsx
  routes/               qual endereço abre cada tela
  components/           usados por mais de uma tela
    atoms/  molecules/  organisms/
  pages/
    <tela>/             today, tasks, money, goals, history, chat e access
      <tela>-page.tsx         só desenha
      use-<tela>-page.ts      o estado da tela
      components/             as peças só desta tela
  shared/               funções de exibição de várias telas
  styles/
```

- `access/` é nova: a tela onde a pessoa cola a chave de acesso.
- No chat entram a lista de conversas, o ícone de espera e o `plan-card`, a base dos cartões de gasto e de tarefa.
- Saem do app `services/`, `repositories/`, o banco e os motores do chat, que vão para a API. `schemas/` e os
  `helpers/` de dinheiro, datas e ids vão para `packages/shared`.

### Contas e regras

- **Ficam todas na API.** Ela devolve o resultado pronto: `GET /goals` traz as metas com progresso, ritmo e a aba
  inicial. O pedido recusado volta com o motivo (`422 { reason }`), e a tela mostra a mensagem.
- **O app só cuida de abas e filtros:** recebe a lista completa, já calculada, e escolhe o que mostrar.
- **Um `GET` não grava.** Hoje, ler as tarefas também fecha os ciclos que terminaram. Isso vira um pedido separado,
  `POST /cycles/settle`, que o app faz ao abrir, antes de ler as tarefas.

### Estado no app

| Estado | Quem cuida |
|---|---|
| O que vem da API | TanStack Query |
| Formulário, aba escolhida, folha aberta | `useState`, no hook da tela ou da peça |
| Partes de um Compound Component | O contexto da peça |
| Chave de acesso | Zustand, `access.store.ts`; quem a guarda no aparelho é o `access-key-storage.ts` |
| Conversa aberta, texto em digitação e plano não confirmado | Zustand, `chat.store.ts` |

- **Sem resposta da API**, por falta de internet ou falha dela, o motivo é `api-unavailable`: a tela avisa, mantém o que
  foi digitado e deixa tentar de novo.
- **O que veio da API vale por 30 segundos** sem perguntar de novo. Gravar atualiza na hora.
- O Zustand fica só nesses dois casos. **O que vem da API nunca é copiado para ele.**
- `stores/` fica ao lado de `queries/`, fora de `app/`, porque o `api-client` também usa a chave.

### Mappers do front-end

Convertem a resposta da API no que a tela desenha (`toView`) e o formulário no pedido (`toRequest`). Ficam num arquivo
`<peca>.mapper.ts`, **ao lado de quem usa**:

```ts
function toView(goal: GoalResponse): GoalCardView { ... }

function toRequest(goalId: string, form: NewGoalForm): Goal { ... }

export const goalMapper = { toView, toRequest };
```

- **As funções não são exportadas:** só o objeto sai do arquivo, mesmo quando há uma função só. Os tipos continuam
  exportados com `export type`.
- Não há pasta `mappers/` no app: cada tela mostra o mesmo dado do seu jeito. O que várias telas usam fica em
  `app/shared/`.
- O mapper do front só converte. Regra e conta são da API. O da API continua sendo uma classe.
- Substituem os arquivos de exibição com nome de conceito (ADR 0009), como `payables.ts` e `expense-cards.ts`, aos
  poucos, com cada tela que passa para a API.

### Componentes do front-end

`app/components/` passa a ter três níveis do Atomic Design. Templates ficam de fora, e as páginas já existem.

| Nível | Como saber | Exemplos |
|---|---|---|
| `atoms/` | Não usa outra peça nossa | `button`, `icon`, `chip`, `input` |
| `molecules/` | Junta peças, mas não conhece nenhum assunto do Prumo | `field`, `bottom-sheet`, `segmented`, `page-header` |
| `organisms/` | Conhece um assunto: tarefa, gasto, navegação | `tab-bar`, `more-menu`, `complete-task-sheet` |

- As peças de uma tela só continuam em `app/pages/<tela>/components/`, sem subníveis.
- **Compound Component** (`<Field><Field.Label>…`) só onde as partes variam: `Field`, `BottomSheet`, `PageHeader` e
  `PlanCard`, a base dos cartões do chat. As outras peças recebem propriedades, como `<Button variant="primary">`.
- O contexto do Compound Component só guarda o que as partes precisam para se desenhar. A lógica continua no hook da
  peça (ADR 0009).
- Entra aos poucos, com cada tela que passa para a API, a começar por Metas.

### O chat como conversa

- **Mecânica:** o balão da pessoa aparece na hora e a caixa fica limpa; um ícone animado mostra a espera; o botão de
  enviar vira o de parar; se falhar, a frase continua na conversa, com "tentar de novo".
- **A conversa fica guardada, em sessões** (BR-C13), com uma lista lateral para abrir as antigas. Entra a tabela `chat_sessions`, e
  cada linha de `chat_requests` passa a dizer de qual sessão é. Ela já guarda a frase, a resposta e o que foi
  confirmado, então a conversa é refeita a partir dela, sem uma tabela de mensagens.
- **A IA continua sem memória:** recebe uma frase por vez. Os textos em volta dos cartões são escritos pelo código.
- **Referência visual:** o exemplo "Claude" do projeto `assistant-ui` (licença MIT), sem usar nome nem logotipo de
  terceiros. O visual detalhado entra com a mudança de layout.

### Acordar os serviços

- Ao abrir, o app chama ao mesmo tempo o `GET /health` da API e o da IA, sem esperar a resposta. Se a IA só fosse
  chamada pela API, começaria a acordar depois dela.
- Os dois respondem sem chave e só dizem se o serviço está no ar. É a única chamada que o app faz direto à IA: as frases
  passam sempre pela API.
- Enquanto a IA não estiver publicada, o app chama só o da API.

### Hospedagem

| Serviço | Onde | Observação |
|---|---|---|
| API | Render, plano grátis | Desliga depois de 15 minutos sem uso |
| Banco | Supabase, plano grátis | |
| IA | Google Cloud Run, na cota grátis | Não cabe no Render grátis: são 512 MB de memória, e o modelo tem 812 MB |

O Cloud Run exige uma conta de cobrança, mesmo para usar só a cota grátis. O teto de gasto ajuda, mas não age na hora.
A IA só é publicada na etapa 7.

### O "hoje"

A API usa o fuso da pessoa para saber que dia é. O servidor costuma estar em UTC e, depois das 21h no Brasil, já
estaria no dia seguinte. O fuso vem de `TIME_ZONE`; sem ela, vale o de São Paulo.

### Testes

Ficam ao lado do código, como hoje. Service usa repository em memória; repository usa um Postgres de verdade, com as
mesmas migrações; tela usa uma API de mentira.

## Ordem de construção

| Etapa | Entrega | Como se sabe que deu certo |
|---|---|---|
| 1. Monorepo | O app em `apps/mobile`, sem mudar o comportamento | Testes, lint, tipos e APK como antes |
| 2. Fundação da API | `apps/api` e `packages/shared`, com o Postgres local e a chave de acesso | A API responde, e um teste passa pelo banco |
| 3. Metas | O primeiro assunto inteiro, da tela ao banco, com a tela de acesso | A tela funciona pela API; o molde é revisto antes de repetir |
| 4. Os outros assuntos | Tarefas, Finanças, Hoje e Histórico | Cada tela deixa de usar o SQLite |
| 5. Chat | O chat pela API, como conversa e com sessões, com as regras e a reserva; `apps/ai` pronto para rodar no PC | Com a IA ligada no PC, a prova de frases tem o resultado de antes; com ela desligada, o chat responde pelas regras |
| 6. Limpeza e publicação | Saem o SQLite e o plugin da IA; a API vai para o Render | O app no celular usa a API publicada |
| 7. IA publicada | `apps/ai` no Google Cloud Run | O chat usa a IA e cai para as regras quando ela falha |

As etapas 1 a 5 são feitas e testadas no PC, sem cadastro em hospedagem.

## Pendente

1. **Quanto esperar pela IA** antes de usar as regras. Proposta: começar com 10 segundos e ajustar depois de medir, na
   etapa 5.
2. **Ajustar um cartão do plano** hoje refaz os avisos no celular. Proposta: cada ajuste vira um pedido à API, para a
   regra ficar num lugar só.
3. **Backup.** Fica para depois, sem prioridade: por enquanto os dados não são importantes. O Supabase grátis não faz.

## Durante a etapa 4

- **A API de cada assunto vem primeiro; as telas mudam juntas no fim.** Finanças, Hoje e Histórico misturam lançamentos
  com tarefas, e concluir uma tarefa pode lançar um valor: com metade dos dados em cada banco, a conta sairia errada.
- **Finanças já está na API:** `GET /finances`, `POST /transactions`, `DELETE /transactions/:transactionId` e
  `PUT /opening-balance`. O app ainda não usa esses endereços.
- Até as telas mudarem, as contas de finanças existem nos dois lados. As do app saem junto com o SQLite.
- Até lá, **o aporte numa meta não desconta do saldo em conta nem entra no "Guardado no mês"** das telas: ele já está no
  banco novo, e elas ainda leem o do aparelho.
- **Tarefas já está na API:** `GET /tasks`, `POST /tasks`, `GET /tasks/:taskId/completion`, `PUT /tasks/:taskId/stage`,
  `PUT /tasks/:taskId/placement` e `DELETE /tasks/:taskId`. O lançamento guarda a tarefa que o gerou (`task_id`).
- **Ciclos já estão na API:** `POST /cycles/settle` (o fechamento, BR-T08 e BR-H08) e `GET` e `PUT`
  `/cycles/current/review` (a revisão do ciclo de hoje). As revisões antigas saem com o histórico.
- **O Histórico já está na API:** `GET /history?timelineLimit=30` traz os meses, os ciclos, as revisões e a linha do
  tempo. Com ele, os assuntos da etapa 4 estão todos no back-end.
- **Sem transação no banco entre tarefa e lançamento:** o lançamento é gravado, ou desfeito, antes da tarefa. Se algo
  falhar no meio, repetir o pedido completa o que faltou.

## Durante a etapa 5

- **O chat já está na API:** `POST /chat/messages`, `POST /chat/plan/check`, `/change`, `/confirm` e `/cancel`, e
  `GET /chat/sessions` e `/chat/sessions/:sessionId`.
- **Cada ajuste de um cartão é um pedido à API** (o item 2 de Pendente, decidido). O plano em conferência continua no
  app, que o manda inteiro em cada pedido; a API não guarda estado entre pedidos.
- **A espera pela IA é de 10 segundos** (`AI_TIMEOUT_MS`), a ajustar depois de medir.

## Durante a etapa 6

- **As telas estão todas na API**, e o app não tem mais banco, regras de negócio nem motor de chat. Saíram o SQLite, o
  plugin da IA e as pastas `controllers/`, `services/`, `repositories/` e `schemas/` do app.
- **O plano do chat é reconferido** (`/chat/plan/check`) ao voltar para a tela, porque o que foi gravado em outra muda
  os avisos.
- **O banco antigo continua no celular** depois de atualizar o app, sem desinstalar. Na versão de teste (debug), o
  arquivo sai pelo `adb`, o que serve para exportar o histórico dos pedidos do chat.

## Consequências

- **Sem internet, o app não funciona**, nem para registrar um gasto.
- **Abrir uma tela e gravar** passam a ter uma pequena espera. Trocar de aba ou filtro continua na hora.
- **A API desliga depois de 15 minutos sem uso** no Render grátis e leva cerca de 1 minuto para voltar: a primeira tela
  depois de um tempo parado demora.
- **Enquanto a IA não for publicada, o chat acerta menos:** as regras só entendem frases simples.
- Os dados financeiros e as frases do chat saem do celular. A API exige a chave, e a IA só aceita pedidos da
  API.
- **O app é de uma pessoa só.** Abrir para outras pede login de verdade e um dono em cada registro do banco.
- Boa parte dos services é reaproveitada. Os repositories e as migrações são reescritos para o Postgres.
- Treinar um modelo novo passa a ser trocar um arquivo no servidor, sem instalar nada no celular.
- Erro de digitação no SQL só aparece ao rodar: os testes de repository precisam cobrir cada consulta.
- O plano grátis do Supabase pausa o projeto depois de cerca de 7 dias com pouco uso; ele é reativado pelo painel.
- **Antes de trocar o app no celular**, exportar o histórico dos pedidos do chat, separado para o próximo treino: ele
  está no banco do aparelho.

## Confirmado na etapa 3

- `createHandlers` dentro de uma classe, com o `validateRequest` e o cliente do Hono, mantém os tipos do pedido e da
  resposta. Um teste da API falha ao conferir os tipos se isso se perder.
