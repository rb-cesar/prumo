# Prumo

App mobile único de tarefas e finanças pessoais, 100% local (React + Vite + Capacitor + SQLite). As tarefas
funcionam como issues, agrupadas em milestones, e podem guardar uma receita ou uma despesa.
Este arquivo é o **guia geral do projeto**: diz o que existe e onde fica. As instruções para a IA estão
no `CLAUDE.md`.

## Telas

Capturas do app no navegador, no tamanho de um celular, com dados de exemplo.

<table>
  <tr>
    <td align="center"><img src="doc/screenshots/01-hoje.png" width="200" alt="Hoje: quanto posso gastar, tarefas atrasadas e do dia"><br><sub><b>Hoje</b><br>quanto posso gastar e o que é para hoje</sub></td>
    <td align="center"><img src="doc/screenshots/02-tarefas.png" width="200" alt="Tarefas: milestones com progresso e valores"><br><sub><b>Tarefas</b><br>milestones e tarefas soltas</sub></td>
    <td align="center"><img src="doc/screenshots/03-milestone.png" width="200" alt="Milestone: progresso, previsto, pago e tarefas"><br><sub><b>Milestone</b><br>andamento, dinheiro e tarefas</sub></td>
    <td align="center"><img src="doc/screenshots/04-tarefa.png" width="200" alt="Tarefa: situação, prazo, valor e histórico"><br><sub><b>Tarefa</b><br>prazo, valor e o que aconteceu</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="doc/screenshots/05-editar-tarefa.png" width="200" alt="Folha para editar uma tarefa"><br><sub><b>Editar tarefa</b><br>o valor é opcional</sub></td>
    <td align="center"><img src="doc/screenshots/06-financas.png" width="200" alt="Finanças: resumo do mês, a pagar e envelopes"><br><sub><b>Finanças</b><br>as tarefas que têm valor</sub></td>
    <td align="center"><img src="doc/screenshots/07-fluxos.png" width="200" alt="Fluxos: ainda sem conteúdo"><br><sub><b>Fluxos</b><br>a automação chega depois</sub></td>
    <td align="center"><img src="doc/screenshots/08-chat.png" width="200" alt="Chat: campo para escrever um pedido"><br><sub><b>Chat</b><br>escrever para o Prumo</sub></td>
  </tr>
</table>

## Mapa do projeto

| Onde | O que é |
|---|---|
| `src/` | o código, em camadas; as camadas estão em `doc/adr/0007-arquitetura-em-camadas.md` e os componentes em `doc/adr/0011-tarefas-como-issues-e-atomic-design.md` |
| `doc/adr/` | decisões de stack e estrutura (o `0001` é o ponto de partida) |
| `doc/standards/` | o padrão de desenvolvimento; o guia está em `doc/standards/README.md` |
| `doc/business-rules/` | regras de negócio, do dono do produto |
| `prumo.html` | protótipo visual das telas, só referência |
| `CLAUDE.md` | instruções para a IA |

## Como rodar e testar

Precisa de Node 24 e pnpm 10.

```bash
pnpm install
pnpm dev          # abre o app no navegador
pnpm check        # lint + tipos + testes
pnpm test:watch   # testes em modo contínuo
pnpm build        # gera dist/
```

### Android

Precisa do JDK 21 (`JAVA_HOME`) e do Android SDK (`ANDROID_HOME`, com a plataforma 36). O Capacitor 8
gera um projeto que exige Java 21; o JDK 17 não serve.

```bash
pnpm build && pnpm exec cap sync android   # copia dist/ para o projeto Android
cd android && ./gradlew assembleDebug      # gera o APK de teste
```

## Licença

Copyright (C) 2026 rb-cesar

O Prumo é software livre: você pode redistribuí-lo e modificá-lo nos termos da versão 3 da GNU General
Public License (GPL-3.0-only). Ele é distribuído **sem nenhuma garantia**. O texto completo está em
[LICENSE](LICENSE).

Bibliotecas, fontes e modelos de terceiros continuam sob as próprias licenças. A licença do código não
concede direito de usar o nome "Prumo" nem o ícone do app para identificar outro produto.
