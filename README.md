# Prumo

App mobile único de tarefas e finanças pessoais (React + Vite + Capacitor + SQLite). Hoje ele roda inteiro no
celular; um back-end próprio está sendo construído, em etapas (`doc/adr/0011-back-end-e-monorepo.md`).
Este arquivo é o **guia geral do projeto**: diz o que existe e onde fica. As instruções para a IA estão
no `CLAUDE.md`.

## Telas

Capturas do app no Android, com dados de exemplo.

<table>
  <tr>
    <td align="center"><img src="doc/screenshots/01-hoje.png" width="200" alt="Hoje: quanto posso gastar, tarefas do dia e saldo"><br><sub><b>Hoje</b><br>quanto posso gastar</sub></td>
    <td align="center"><img src="doc/screenshots/02-hoje-continuacao.png" width="200" alt="Hoje: cartão do ciclo, próximos 7 dias e meta em foco"><br><sub><b>Hoje, abaixo</b><br>ciclo, próximos 7 dias e meta</sub></td>
    <td align="center"><img src="doc/screenshots/16-revisao-do-ciclo.png" width="200" alt="Folha da revisão do ciclo com as três perguntas"><br><sub><b>Revisão do ciclo</b><br>o que funcionou e o que muda</sub></td>
    <td align="center"><img src="doc/screenshots/03-tarefas.png" width="200" alt="Tarefas do ciclo semanal em A fazer, Fazendo e Feito"><br><sub><b>Tarefas</b><br>ciclo semanal</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="doc/screenshots/04-tarefas-backlog.png" width="200" alt="Backlog de tarefas"><br><sub><b>Backlog</b><br>o que ainda não tem semana</sub></td>
    <td align="center"><img src="doc/screenshots/05-financas.png" width="200" alt="Finanças: envelopes do mês e saldo em conta"><br><sub><b>Finanças</b><br>envelopes do mês</sub></td>
    <td align="center"><img src="doc/screenshots/06-financas-lancamentos.png" width="200" alt="Finanças: a pagar, a receber e lançamentos"><br><sub><b>Lançamentos</b><br>agrupados por dia</sub></td>
    <td align="center"><img src="doc/screenshots/07-metas-curto-prazo.png" width="200" alt="Metas de curto prazo com progresso e ritmo necessário"><br><sub><b>Metas</b><br>curto prazo</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="doc/screenshots/08-metas-longo-prazo.png" width="200" alt="Metas de longo prazo"><br><sub><b>Metas</b><br>longo prazo</sub></td>
    <td align="center"><img src="doc/screenshots/09-meta-aporte.png" width="200" alt="Aporte numa meta"><br><sub><b>Aporte</b><br>guardar numa meta</sub></td>
    <td align="center"><img src="doc/screenshots/10-nova-meta.png" width="200" alt="Folha para criar uma nova meta"><br><sub><b>Nova meta</b><br>valor, prazo e quanto já tem</sub></td>
    <td align="center"><img src="doc/screenshots/11-historico-meses.png" width="200" alt="Histórico: entradas e saídas por mês"><br><sub><b>Histórico</b><br>entrou e saiu por mês</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="doc/screenshots/12-historico-meses-insights.png" width="200" alt="Histórico: insights e tabela dos meses"><br><sub><b>Insights</b><br>o que os números dizem</sub></td>
    <td align="center"><img src="doc/screenshots/13-historico-ciclos.png" width="200" alt="Histórico: ciclos semanais com tarefas e gasto"><br><sub><b>Ciclos</b><br>semana a semana</sub></td>
    <td align="center"><img src="doc/screenshots/14-historico-revisoes.png" width="200" alt="Histórico: revisões dos ciclos"><br><sub><b>Revisões</b><br>o que você aprendeu</sub></td>
    <td align="center"><img src="doc/screenshots/15-historico-cronologia.png" width="200" alt="Histórico: cronologia de lançamentos e tarefas"><br><sub><b>Cronologia</b><br>o que aconteceu e o que custou</sub></td>
  </tr>
</table>

## Mapa do projeto

| Onde | O que é |
|---|---|
| `apps/mobile/` | o app: código em camadas (`src/`), migrações do banco e projeto Android; a árvore está em `doc/adr/0007-arquitetura-em-camadas.md` |
| `apps/api/` | a API: código (`src/`) e migrações do Postgres |
| `apps/ai/` | o serviço da IA do chat |
| `packages/shared/` | o que o app e a API usam: dinheiro, datas e ids |
| `doc/adr/` | decisões de stack e estrutura (o `0001` é o ponto de partida) |
| `doc/standards/` | o padrão de desenvolvimento; o guia está em `doc/standards/README.md` |
| `doc/business-rules/` | regras de negócio, do dono do produto |
| `prumo.html` | protótipo visual das telas, só referência |
| `CLAUDE.md` | instruções para a IA |

## Como rodar e testar

Precisa de Node 24 e pnpm 10. Os comandos rodam na raiz do projeto.

```bash
pnpm install
pnpm dev          # abre o app no navegador; precisa da API ligada e de uma chave (veja abaixo)
pnpm check        # lint + tipos + testes
pnpm test:watch   # testes em modo contínuo
pnpm build        # gera apps/mobile/dist/
```

### API

Precisa do Docker ligado, para o Postgres de desenvolvimento. Os testes da API também o usam.

```bash
cp apps/api/.env.example apps/api/.env   # só na primeira vez
pnpm api:db                              # liga o banco
pnpm api:migrate                         # aplica as migrações que faltam
pnpm api:dev                             # liga a API em http://localhost:3000
pnpm api:key create "Meu celular"        # cria a chave de um aparelho e a mostra uma única vez
pnpm api:key revoke "Meu celular"        # cancela a chave
```

O app procura a API em `http://localhost:3000`. Para usar outro endereço, defina `VITE_API_URL` ao rodar ou gerar o app.
Por ora só Metas vem da API; os outros assuntos continuam no banco do aparelho.

### Android

Precisa do JDK 21 (`JAVA_HOME`) e do Android SDK (`ANDROID_HOME`, com a plataforma 36). O Capacitor 8
gera um projeto que exige Java 21; o JDK 17 não serve.

```bash
pnpm build
cd apps/mobile
pnpm exec cap sync android              # copia dist/ para o projeto Android
cd android && ./gradlew assembleDebug   # gera o APK de teste
```

## Licença

Copyright (C) 2026 rb-cesar

O Prumo é software livre: você pode redistribuí-lo e modificá-lo nos termos da versão 3 da GNU General
Public License (GPL-3.0-only). Ele é distribuído **sem nenhuma garantia**. O texto completo está em
[LICENSE](LICENSE).

Bibliotecas, fontes e modelos de terceiros continuam sob as próprias licenças. A licença do código não
concede direito de usar o nome "Prumo" nem o ícone do app para identificar outro produto.
