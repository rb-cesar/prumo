# Prumo

App mobile único de tarefas e finanças pessoais (React + Vite + Capacitor), com API própria, em monorepo: o app fica
em `apps/mobile/` e a API em `apps/api/`. Back-end: `doc/adr/0011-back-end-e-monorepo.md`; tarefas,
milestones e finanças: `doc/adr/0012-tarefas-como-issues.md`; fluxos e motor de
automação: `doc/adr/0013-trama-engine-e-fluxos.md`. Decisões de stack:
`doc/adr/0001-stack-e-estrutura.md`. Protótipo visual: `prumo.html` (110 KB, ~30 mil tokens): **não abra, nem em parte, a menos que o dono peça.** Se pedir, leia só o trecho da tela em questão. A regra vale só para este arquivo local, não para o artefato publicado.

## Comandos

Na raiz: `pnpm dev`, `pnpm check` (lint, tipos e testes) e `pnpm build`. Os do Capacitor rodam em `apps/mobile`. Os da
API começam com `pnpm api:` (README); os testes dela precisam do Docker ligado.

## Padrão de desenvolvimento

- O padrão **deste projeto** é a cópia em `doc/standards/`: entrada `README.md`, e valem
  `PADRAO-NUCLEO.md` e `PADRAO-FRONTEND.md`. **Não leia `C:\Dev` nem `D:\Dev`.**
- Não há `PADRAO-BACKEND.md`: a API segue o ADR 0011. Citações a §3.1–§3.5 e §4 apontam para ele: ignore, o texto
  local basta.
- Divergir da cópia é decisão registrada num ADR em `doc/adr/`. O ADR registra a decisão; **não precisa
  justificar por que ela difere do padrão**. Onde um ADR mudou a cópia, vale o ADR.
- A fatia 0 (fundação) foi aprovada em 2026-11-15. O andamento está nas issues e nos milestones do GitHub (`rb-cesar/prumo`).

### Quando consultar

- **Peça no molde: não consulte.** Siga o código existente.
- **Peça fora do molde, dúvida de onde algo fica, ou revisão final (§10.2 do núcleo): consulte só a seção
  necessária** (tabela "tarefa → seções" da entrada). Seção já lida na sessão não se lê de novo.
- **Peça** = arquivo ou pasta com papel próprio. **No molde** = existe no projeto uma peça do mesmo tipo que dá para
  abrir e copiar.
- **Fora do molde** = o primeiro de um tipo, ou uma peça que precisa fugir do formato (arquivo de regra acima de ~300
  linhas).
- **Na dúvida, trate como fora do molde** e leia só a seção daquela peça.

## Regras de negócio

- `doc/business-rules/` é do dono do produto. **Não leia, liste nem busque nessa pasta por conta própria:
  só entre nela quando ele pedir** (ou apontar um arquivo). Só crie ou altere um arquivo ali se ele pedir.
- Se faltar a regra de negócio para o que está implementando, ou ela for ambígua, **pergunte a ele**;
  não vá procurar na pasta e não invente a regra.
