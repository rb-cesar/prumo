# Trama Engine

O motor de automação do Prumo. É um pacote separado: não importa nada do app, só o `zod`.

```
sinal ("tarefa fechada", "o relógio andou")
  → receive: cada fluxo ligado que responde ao sinal ganha uma execução
  → advance: dá os passos da fila, um por um, e guarda cada um
```

Os arquivos ficam em `src/`. A arquitetura é a de **microkernel** (um núcleo pequeno, e o resto se encaixa
nele), com **eventos** fazendo o motor andar e **portas** para tudo o que é de fora:

```
src/
├── kernel/     o núcleo: recebe o evento, dá os passos e registra os plugins
├── events/     o que faz o motor andar
├── ports/      o que o motor pede para fora
├── node/       o Node comum, que trata os dados com o código de quem monta
├── plugins/    os Triggers e as Actions, um plugin por pasta: internal/ e external/
├── external/   o que recebe os serviços de fora (Agenda, GitHub)
├── model/      os dados: fluxo, execução e diagrama
├── editor/     ajuda a tela a montar um fluxo
└── testing/    versões falsas das portas, para testes
```

| Arquivo | O que é |
|---|---|
| `kernel/trama-engine.ts` | O executor. Não conhece nenhum bloco pelo nome |
| `kernel/progress.ts` | Lê até onde uma execução chegou e diz que passos vêm depois |
| `kernel/registry.ts` | Recebe a lista dos plugins e responde sobre um bloco pelo tipo |
| `kernel/block.ts` | O contrato que todo bloco segue |
| `events/signal.ts` | Os sinais: o que aconteceu com uma tarefa, o prazo dela, o relógio, um serviço de fora |
| `ports/` | Uma porta por arquivo: ler fluxos, guardar execuções, mexer em tarefas, avisar, rodar script. `flow-tools.ts` junta as que os blocos usam |
| `plugins/index.ts` | A lista dos blocos ligados |
| `node/node.ts` | O Node comum: os campos que entram, o código e os campos que saem |
| `plugins/internal/` | `task/`, `milestone/`, `schedule/`, `notice/`. Um arquivo por Trigger ou Action, que se descreve inteiro: ajustes, o que espera, exemplo e o que faz |
| `external/` | `adapter.ts` (as quatro peças), `external-event-factory.ts` (acha o tradutor), `inbox.ts` (descarta repetidos) e `listening.ts` (o que os fluxos ligados escutam) |
| `plugins/external/google-calendar/`, `github/`, `google-sheets/` e `google-drive/` | Action e, em quem tem Trigger, a tradução (`events/`, um arquivo por tipo) |
| `model/flow.ts`, `run.ts`, `data.ts` | Os formatos: o fluxo, a execução e os dados |
| `model/diagram.ts` | Lê o desenho: o que se liga a quê, que dados passam, o que falta |
| `model/value-source.ts` | De onde vem o valor de um campo de Action: do Node anterior, escrito nela ou, num texto, os dois juntos |
| `model/moments.ts` | Contas com dia e hora de um fuso |
| `editor/diagram-editing.ts` | Muda o desenho: pôr, trocar e tirar blocos e ligações |
| `editor/diagram-inspection.ts` | Confere o desenho para a tela: o que cada bloco recebe e o que falta |
| `editor/node-writing.ts` | O ponto de partida de um Node novo |
| `editor/rehearsal.ts` | O teste: roda o fluxo com exemplos, sem criar nem mudar nada |

São duas portas de entrada: `index.ts` (`trama-engine`), com o motor, e `editor.ts`
(`trama-engine/editor`), só com o que uma tela precisa para montar um fluxo.

### O caminho de um evento

`evento → kernel → plugin → porta → API`. Por exemplo, num fluxo "tarefa criada → avisar":

1. A API grava a tarefa e entrega o evento (`events/signal.ts`) ao motor, em `receive`.
2. O `kernel` pergunta a cada fluxo ligado se o bloco de entrada responde a esse evento. Quem responde
   (`plugins/internal/milestone/milestone.trigger.ts`) ganha uma execução.
3. Em `advance`, o `kernel` dá o próximo passo e chama o bloco (`plugins/internal/notice/notice.action.ts`), sem saber
   qual é.
4. O bloco pede o aviso pela porta `ports/notices.ts`.
5. A API, que implementa a porta, guarda o aviso no banco.

### Três regras de import

1. O `kernel` não importa nenhum plugin pelo nome. O registro importa só a lista (`plugins/index.ts`).
2. Um plugin não importa outro plugin.
3. Só a API sabe usar o banco, o Google ou o GitHub. Ela implementa as portas, fora do pacote.

O lint (`biome.json`, na raiz) barra quem quebrar.

### Criar um serviço de fora

1. `plugins/external/<serviço>/`: o Trigger (com `listensTo`), a Action e um tradutor por tipo em `events/`.
2. Uma porta em `ports/` para o que a Action faz.
3. Na API, um `ExternalAdapter` (status, listen, forget) em `services/`, o cliente em `infra/`, e a entrada na
   lista de adaptadores do `automation.service.ts`.

## Criar um bloco

1. Crie o arquivo em `src/plugins/internal/<plugin>/` com `defineInput` (Trigger) ou `defineOutput` (Action).
   O `plugins/internal/schedule/schedule.trigger.ts` é um bom exemplo curto. Um plugin novo é uma pasta nova: ponha
   o nome dela também na regra dos plugins em `biome.json`.
2. Acrescente uma linha em `src/plugins/index.ts`.
3. Diga como ele aparece na tela em `apps/mobile/src/app/shared/flow-block-displays.ts` e que frase ele mostra em
   `flow-block-phrase.ts`, no app. O TypeScript cobra os dois.

Se o bloco precisa de algo novo do mundo de fora (uma agenda, por exemplo), isso vira um arquivo novo em
`ports/`, entra em `ports/flow-tools.ts`, e quem usa o motor entrega a implementação.

## O que o motor garante

- **Um passo guardado antes de ser dado.** Desligar a API no meio só adia.
- **Repetir não duplica.** O id do passo é a execução mais o bloco, e a tarefa criada usa esse id.
- **Cada bloco roda no máximo uma vez por execução.** Quando dois caminhos se juntam, o bloco espera os
  dois chegarem ou serem descartados pela decisão.
- **`null` no código de um Node para o caminho**, sem erro.
- **Dinheiro que passou por um código pede ok**, mesmo que o bloco não esteja marcado para pedir.
- **Um sinal começa cada fluxo uma vez só**, porque a chave do sinal faz parte do id da execução.
- **Mudar o fluxo não muda o que já está em andamento**: a execução leva uma cópia do diagrama.
- **Bloco que falha não derruba o motor**: vira um passo que falhou, e dá para tentar só ele de novo.

O motor não chama `receive` nem `advance` sozinho. Quem usa chama quando algo acontece, um de cada vez.

## De onde veio cada ideia

A Trama Engine foi desenhada a partir do
[estudo de motores de código aberto](https://claude.ai/artifact/LGHQvvMJ9VjRteM1qeJypG). O código é
próprio: até aqui nenhum trecho foi copiado. Quem adaptar um trecho põe o crédito e a licença no arquivo
e muda a última coluna desta tabela.

| Projeto | Licença | Ideia | Onde está aqui | Código |
|---|---|---|---|---|
| [n8n](https://github.com/n8n-io/n8n) | Sustainable Use License | O diagrama é só um dado (blocos e ligações), a fila de blocos prontos e a espera de quem tem mais de uma entrada | `model/flow.ts`, `advance` em `kernel/trama-engine.ts`, `kernel/progress.ts` | Só a ideia. A licença não permite copiar |
| [Activepieces](https://github.com/activepieces/activepieces) | MIT, fora de `ee` | Cada bloco se descreve inteiro, com os ajustes em Zod e uma função `run`; a execução termina na versão do fluxo em que começou | `kernel/block.ts`, `plugins/`, `kernel/registry.ts`, `diagram` em `model/run.ts` | Nenhum trecho |
| [Node-RED](https://github.com/node-red/node-red) | Apache 2.0 | Os dados andam como mensagem de um bloco ao próximo; laços precisam de trava. Lá é um contador; aqui o laço nem se desenha | `model/data.ts`, `link` em `model/diagram.ts` | Nenhum trecho |
| [Huginn](https://github.com/huginn/huginn) | MIT | Gravar o acontecimento antes de agir e lembrar o último lido | `receive` e a chave do sinal aqui; `events`, com `is_read_by_flows`, na API | Nenhum trecho |
| [vFlow](https://github.com/ChaoMixian/vFlow) | GPL-2.0 ou posterior | Escolher o dado do bloco anterior sem digitar fórmula | `needs` de cada bloco | Nenhum trecho |

Fora do pacote, o Prumo usa duas bibliotecas do mesmo estudo: o React Flow (MIT), no desenho das telas, e o QuickJS
(MIT), no script, na API.

### Regras do estudo que ficaram diferentes

- **Falha de rede tentada até 3 vezes:** nenhum bloco desta versão usa a rede. O que falha para, mostra
  em que bloco parou e pode ser tentado de novo pela pessoa. A regra entra com o primeiro conector.
- **Um gatilho por fluxo:** o diagrama aceita mais de uma entrada. Cada uma começa a sua execução.
- **Um fluxo não dispara a si mesmo:** aqui é mais fechado. O que um fluxo faz não dispara fluxo nenhum,
  porque fluxo que chama outro ficou fora da primeira versão.

## Testar

`pnpm test` nesta pasta, ou `pnpm check` na raiz, que confere tudo.
