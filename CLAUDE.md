# Prumo

App mobile único de tarefas e finanças pessoais, 100% local (React + Vite + Capacitor + SQLite).
Decisões de stack: `doc/adr/0001-stack-e-estrutura.md`. Organização das pastas: `doc/adr/0005-organizacao-das-pastas.md`; `shared/` e `infra/`: `doc/adr/0006-shared-por-tipo-e-classes-na-infra.md`. Protótipo visual: `prumo.html` (110 KB, ~30 mil tokens): **não abra, nem em parte, a menos que o dono peça.** Se pedir, leia só o trecho da tela em questão. A regra vale só para este arquivo local, não para o artefato publicado.
Valem também as regras do `CLAUDE.md` global (estrutura por pressão, regra pura, testes).

## Padrão de desenvolvimento

- O padrão **deste projeto** é a cópia em `doc/standards/`: entrada `README.md`, e valem
  `PADRAO-NUCLEO.md` e `PADRAO-FRONTEND.md`. **Não leia `C:\Dev` nem `D:\Dev`.**
- Não há `PADRAO-BACKEND.md` (não há servidor). Citações a §3.1–§3.5 e §4 apontam para ele: ignore, o texto
  local basta.
- Divergir da cópia é decisão registrada num ADR em `doc/adr/`. O ADR registra a decisão; **não precisa
  justificar por que ela difere do padrão**.
- A fatia 0 (fundação) foi aprovada em 2026-11-15. O andamento está nas issues e nos milestones do GitHub (`rb-cesar/prumo`).

### Quando consultar

- **Peça no molde: não consulte.** Siga o código existente e o resumo abaixo.
- **Peça fora do molde, dúvida de onde algo fica, ou revisão final (§10.2 do núcleo): consulte só a seção
  necessária** (tabela "tarefa → seções" da entrada). Seção já lida na sessão não se lê de novo.
- **Onde cada peça fica:** `doc/adr/0005-organizacao-das-pastas.md` (vale no lugar da árvore do §11.3) e,
  para `shared/` e `infra/`, o `doc/adr/0006-shared-por-tipo-e-classes-na-infra.md`.
- **Peça** = arquivo ou pasta com papel próprio (página, hook, classe de `domain/`, preparação de `views/`,
  componente, repositório, adaptador de `infra/`, migração). **No molde** = existe no projeto uma peça do
  mesmo tipo que dá para abrir e copiar (outra página como `pages/tasks/`, outra classe como `Task`, outro
  repositório como `repositories/tasks.ts`, um campo novo, um teste no formato dos vizinhos).
- **Fora do molde** = o primeiro de um tipo (primeiro adaptador de `infra/`, primeira migração, componente que
  vira pasta, tipo que o resumo não cobre) ou uma peça que precisa fugir do formato (arquivo de regra acima
  de ~300 linhas).
- **Antes de existir uma tela de exemplo** (fatia 1 pronta), tudo é fora do molde: o padrão é a referência.
- **Na dúvida, trate como fora do molde** e leia só a seção daquela peça.

### Resumo do dia a dia

Resumo; se divergir de `doc/standards/`, vale a cópia, **menos no que os ADRs 0005 e 0006 mudaram**. Entre parênteses,
a seção do porquê.

- Em `pages/<tela>/`: `*-page.tsx` só desenha; `hooks/use-<tela>-page.ts` controla a tela (`useXPage`,
  `XPageDeps`); `components/` é da tela; `views/` prepara o que aparece, em TypeScript **sem React**.
- **Regras em um lugar só:** `src/domain/<área>/`, mesmo que só uma tela use. Continuaria valendo sem a tela?
  É `domain/`. Só decide como aparece? É `views/`. `domain/` não importa telas, repositórios nem `infra/`.
- **Actions** em `src/actions/`: a classe `ActionGroup` (`action-group.ts`) e `app-actions.ts` na raiz; cada
  grupo é uma classe que herda dela, em `actions/<assunto>/`, com o teste (`doc/design/actions.md`). O que a IA
  pode pedir de cada grupo está no `<assunto>-catalog.ts` dele.
- A tela recebe dados por um repositório de `repositories/<assunto>.ts` (`XRepository`, com as versões SQLite e
  falsa); nunca há SQL na tela (§6.7).
- Classe imutável para conceito com identidade e regra (converte com `fromRecord` e `toRecord`). Cálculo e
  exibição também em classes, uma por conceito (ADR 0003). Os recortes de uma lista devolvem outra lista e se
  encadeiam.
- Preparação de tela usada por mais de uma tela vai para `shared/views/`. Componente continua nascendo na
  tela: a segunda copia, a terceira compartilha, em `shared/components/`. Página nunca importa de outra
  página (§6.3).
- `shared/` se divide em `components/`, `views/` (sem React), `hooks/` e `queries/`, e não guarda regra.
  A moldura do app fica em `src/app/`. Na `infra/` (`database/`, `chat/`), o que tem comportamento é classe.
- Sem `index.ts` em `domain/` e `views/`. Tipo mora ao lado de quem o produz, com `import type` (§6.8, §6.9).
- Estado da tela é uma união `loading | error | ready`. Consultas são hooks do TanStack Query; as
  chaves ficam em `repositories/<assunto>.ts` (§6.6).
- Dinheiro em centavos (`amountInCents`), datas `AAAA-MM-DD`, ids gerados no aparelho, `updatedAt` e
  `deletedAt` em todo registro (§12.4).

## Regras de negócio

- `doc/business-rules/` é do dono do produto. **Não leia, liste nem busque nessa pasta por conta própria:
  só entre nela quando ele pedir** (ou apontar um arquivo). Só crie ou altere um arquivo ali se ele pedir.
- Se faltar a regra de negócio para o que está implementando, ou ela for ambígua, **pergunte a ele**;
  não vá procurar na pasta e não invente a regra.
