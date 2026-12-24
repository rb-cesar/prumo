# 0013 — Trama Engine em pacote próprio e fluxos em diagrama

- **Data:** 2026-12-22
- **Status:** aceita pelo dono do produto em 2026-12-22, menos o que está em "Escolhas desta entrega"
- **O que muda nos outros ADRs:**
  - 0011: entra `packages/trama-engine`; a API passa a fazer coisas sem ninguém pedir, com um relógio próprio;
  - 0012: a aba Fluxos ganha conteúdo, e `task_events` ganha `is_read_by_flows`.
- **Referências:** ADRs 0011 e 0012; `packages/trama-engine/README.md`

## Contexto

O dono do produto quer que o app faça coisas sozinho, com fluxos que ele monta pelo toque: um diagrama simples, de
cima para baixo, com conectores só nas pontas e o tratamento no meio. Pediu um motor próprio, baseado no que existe
de código aberto, separado do resto e em pacote, e um bloco de JavaScript que só recebe, trata e entrega dados.

## Decisão

### O motor é um pacote

- A **Trama Engine** fica em `packages/trama-engine`, com testes e README próprios. É usada pelo workspace do pnpm e
  não é publicada. Não importa nada do Prumo.
- Dentro dela não há camadas nem services. A arquitetura é a de **microkernel**: um **executor** que não conhece
  nenhum bloco pelo nome, um **registro**, **plugins** com blocos que se descrevem inteiros, **eventos** que fazem o
  motor andar e **portas** para o mundo de fora. A árvore e as regras de import, que o lint cobra, estão no README do
  pacote.
- São duas portas de entrada: `trama-engine`, com o motor, para a API; e `trama-engine/editor`, com funções puras que
  montam e conferem o desenho, para as telas. O lint barra a primeira nas telas.
- De onde veio cada ideia, com a licença, está no README do pacote.

### O motor roda na API

| Papel | Onde, em `apps/api/src/` |
|---|---|
| Guardar fluxos, execuções, passos e avisos | `repositories/flow*.repository.ts` |
| Contar ao motor o que houve com as tarefas, e criar ou mudar tarefas | `services/flow-task.service.ts` |
| Pôr o motor para andar, um passo por vez | `services/automation.service.ts` |
| Chamar o motor quando algo é gravado | `middlewares/automation.middleware.ts` |
| Chamar o motor de tempos em tempos | `infra/repeating-timer.ts` |
| Rodar o script | `infra/script-sandbox/` |

- O motor anda quando a API liga, a cada 30 segundos e depois de cada gravação em tarefas e chat, antes da resposta:
  a tela já lê o resultado do fluxo.
- Ele lê `task_events` e marca o que leu. O que um fluxo faz tem origem `flow` e não dispara outro fluxo.
- Os horários dos fluxos seguem o `TIME_ZONE` da API.

### O script

- Roda no **QuickJS** (um JavaScript à parte, em WebAssembly) dentro de um **worker** do Node. Não existe tela, rede,
  banco nem relógio lá dentro.
- Limites: 1 segundo, 16 MB de memória e 100 mil caracteres na saída. O que não se interrompe sozinho é encerrado
  junto com o worker.
- Tarefa com valor criada depois de um script pede sempre o ok da pessoa.

### Os avisos

- A API guarda o aviso em `flow_notices`. O app busca, mostra pelo `@capacitor/local-notifications` e diz que
  recebeu. Sem permissão do celular, o aviso continua guardado.

### O diagrama

- Usa o **React Flow** (`@xyflow/react`, MIT), e a atribuição fica na tela. As cores vêm só dos tokens.
- Cada mudança é gravada sozinha. Se a API não responder, a tela avisa e tenta de novo.

## Escolhas desta entrega

O dono do produto ainda não falou destas:

- **Sem empurrar avisos para o celular.** Com o app fechado, só aparece o aviso que já tinha sido buscado e marcado
  para depois. Avisar na hora pede o Firebase.
- **Sem nada que mantenha a API acordada.** No plano grátis, o Render a desliga depois de 15 minutos sem pedidos, e os
  fluxos param junto. Ao acordar, o motor recupera o que aconteceu nas tarefas e as esperas vencidas; o bloco "Todo dia"
  recupera só o horário do dia.

## Consequências

- Google Agenda, GitHub e a aba Conectores ficam para outra entrega. Um conector novo é um bloco, uma linha no
  registro, uma linha na exibição e, se preciso, uma porta.
- O desenho não aceita círculo, então o motor não precisa de trava contra laço.
- O motor supõe uma API só no ar. Com duas, as duas dariam os mesmos passos.
