# 0012 — Trama Engine em pacote próprio e fluxos em diagrama

- **Data:** 2026-12-22
- **Status:** aceita.
- **Referências:** ADR 0001; ADR 0007; ADR 0010; ADR 0011; `packages/trama-engine/README.md`

## Contexto

O dono do produto quer que o app faça coisas sozinho, com fluxos que ele monta pelo toque: um diagrama simples,
de cima para baixo, com conectores só nas pontas e o tratamento no meio. Pediu um motor próprio, baseado no que
existe de código aberto, separado do resto do app e em pacote, e um bloco de JavaScript que só recebe, trata e
entrega dados.

## Decisão

### O motor é um pacote

- A **Trama Engine** fica em `packages/trama-engine`, com testes e README próprios. O app a usa como dependência do
  workspace do pnpm, e ela não é publicada. Não importa nada do app.
- Dentro dela não há camadas nem services: são **blocos** que se descrevem inteiros, um **registro** com a lista
  deles e um **executor** que não conhece nenhum pelo nome. O que ela precisa do mundo de fora está em `ports.ts`,
  e o app entrega as implementações.
- De onde veio cada ideia, com a licença, e em que ela difere do estudo estão no README do pacote.

### Onde o app se liga ao motor

| Papel | Onde |
|---|---|
| Guardar fluxos, execuções e até onde o motor leu | `flow.repository.ts`, `flow-run.repository.ts`, `flow-cursor.repository.ts` |
| Contar ao motor o que aconteceu com as tarefas, e criar ou mudar tarefas | `flow-task.service.ts` |
| Pôr o motor para andar, um passo por vez | `automation.service.ts` |
| Avisos do celular | `infra/notifier/` |
| Rodar o script | `infra/script-sandbox/` |

- O motor lê `task_events` (ADR 0011). O que um fluxo faz tem origem `flow` e não dispara outro fluxo.
- `useAutomationRunnerController`, na raiz do app, põe o motor em dia ao abrir, ao voltar para o app, a cada mudança
  nas tarefas e a cada 30 segundos.
- A tela não importa o pacote: os tipos chegam pelos controllers, e o lint barra o resto.

### O script

- Roda no **QuickJS** (um JavaScript à parte, em WebAssembly) dentro de um **Web Worker**. Não existe tela, rede,
  banco nem relógio lá dentro.
- Limites: 1 segundo, 16 MB de memória e 100 mil caracteres na saída. O que não se interrompe sozinho é encerrado
  junto com o worker.
- Tarefa com valor criada depois de um script pede sempre o ok da pessoa.

### O diagrama

- Usa o **React Flow** (`@xyflow/react`, MIT). A atribuição "React Flow" fica na tela.
- As cores vêm só dos tokens, em `src/app/styles/flows.css`.

## Consequências

- **Com o app fechado, os fluxos não rodam.** Ao abrir, o motor recupera o que aconteceu nas tarefas e retoma as
  esperas vencidas. O bloco "Todo dia" recupera só o horário de hoje. Aviso já marcado para depois aparece mesmo com
  o app fechado.
- Google Agenda, GitHub, servidor e a aba Conectores ficam para outra entrega. Um conector novo é um bloco, uma linha
  no registro, uma linha na exibição e, se preciso, uma porta.
- Um bloco no desenho não pode girar em círculo, então o motor não precisa de trava contra laço.
- `pnpm check` confere o app e o pacote.
