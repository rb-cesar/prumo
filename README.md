# Prumo

App mobile único de tarefas e finanças pessoais (React + Vite + Capacitor), com um back-end próprio (Hono +
Postgres). As decisões do back-end estão em `doc/adr/0011-back-end-e-monorepo.md`.
Este arquivo é o **guia geral do projeto**: diz o que existe e onde fica. As instruções para a IA estão
no `CLAUDE.md`.

## Telas

Capturas do app no navegador, no tamanho de um celular, com dados de exemplo.

<table>
  <tr>
    <td align="center"><img src="doc/screenshots/01-hoje.png" width="200" alt="Hoje: quanto posso gastar e as tarefas de hoje"><br><sub><b>Hoje</b><br>quanto posso gastar e o que é para hoje</sub></td>
    <td align="center"><img src="doc/screenshots/02-tarefas.png" width="200" alt="Tarefas: milestones com progresso e valores"><br><sub><b>Tarefas</b><br>milestones e tarefas soltas</sub></td>
    <td align="center"><img src="doc/screenshots/03-milestone.png" width="200" alt="Milestone: progresso, previsto, pago e tarefas"><br><sub><b>Milestone</b><br>andamento, dinheiro e tarefas</sub></td>
    <td align="center"><img src="doc/screenshots/04-tarefa.png" width="200" alt="Tarefa: situação, prazo, valor e o que aconteceu"><br><sub><b>Tarefa</b><br>prazo, valor e o que aconteceu</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="doc/screenshots/05-editar-tarefa.png" width="200" alt="Folha para editar uma tarefa"><br><sub><b>Editar tarefa</b><br>o valor é opcional</sub></td>
    <td align="center"><img src="doc/screenshots/06-financas.png" width="200" alt="Finanças: resumo do mês, a pagar e envelopes"><br><sub><b>Finanças</b><br>as tarefas que têm valor</sub></td>
    <td align="center"><img src="doc/screenshots/07-fluxos.png" width="200" alt="Fluxos: a lista, com o desenho de cada um e o botão de ligar"><br><sub><b>Fluxos</b><br>o que o Prumo faz sozinho</sub></td>
    <td align="center"><img src="doc/screenshots/08-chat.png" width="200" alt="Chat: o pedido escrito e os cartões para conferir"><br><sub><b>Chat</b><br>escrever para o Prumo</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="doc/screenshots/09-diagrama.png" width="200" alt="Diagrama de um fluxo: entrada, tratamento e saída"><br><sub><b>Diagrama</b><br>montar um fluxo pelo toque</sub></td>
    <td align="center"><img src="doc/screenshots/10-script.png" width="200" alt="Bloco Tratar dados, com o código e o resultado"><br><sub><b>Tratar dados</b><br>um script que só recebe e devolve</sub></td>
  </tr>
</table>

## Mapa do projeto

| Onde | O que é |
|---|---|
| `apps/mobile/` | o app: telas, consultas à API (`src/`) e projeto Android; a árvore está em `doc/adr/0011-back-end-e-monorepo.md` |
| `apps/api/` | a API: código (`src/`) e migrações do Postgres |
| `apps/ai/` | o serviço da IA do chat |
| `packages/shared/` | o que o app e a API usam: dinheiro, datas, ids e o formato dos pedidos |
| `packages/trama-engine/` | o motor dos fluxos; o guia está no README dele |
| `doc/adr/` | decisões de stack e estrutura (o desenho atual está no `0011`, no `0012` e no `0013`) |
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
Na primeira vez, o app pede a chave criada com `pnpm api:key create`.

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
