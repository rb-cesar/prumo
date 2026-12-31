# ADR 0025: as automações na Yuna, com CRUD em cada serviço

Data: 2026-12-30. Situação: aceito.

## Decisão

- A Yuna ganha a terceira aba, Automações. Ela monta e roda os fluxos da Trama Engine, que continua a
  mesma: o app usa só `trama-engine/editor`.
- A ação é escolhida no "+" (serviço, depois o que fazer). O passo mostra só os campos, sem "recurso"
  nem "operação". Código é um passo próprio.
- Cada serviço tem buscar, criar, mudar e apagar até onde ele permite (o GitHub não apaga issues).
- Quando chega uma lista, o passo novo age em cada item dela, inclusive o Código.
- Buscas rodam de verdade no teste de um passo; o que cria, muda ou apaga nunca roda no teste.
- Um texto pode misturar o que se escreve com `{dados}`.
- A automação é um diagrama livre, como no n8n: arrastar cards, zoom, puxar fio, "+" com busca, um
  toque para Abrir ou Excluir e dois para abrir. Executar pinta o caminho de verde com a contagem de
  itens. O card também se exclui dentro dele; a automação, na lixeira do cabeçalho, com confirmação. O nome fica no toque sobre o título.
- O diagrama é um desenho só: quem sente os dedos é a área toda, e o que se move anda por
  `transform` na thread de interface (reanimated), sem refazer a tela. Os fios são SVG
  (`react-native-svg`).

## Onde cada coisa mora

- `packages/trama-engine/src/plugins`: cada bloco descreve as suas ações (nome, para que serve, campos,
  o que é obrigatório, se pede ok). É a única lista: o "+", o formulário do passo e a Yuna saem dela.
- `packages/trama-engine/src/editor`: pôr, ligar e ordenar passos (`action-steps.ts`), ler e gravar um
  campo (`params.ts`) e montar um fluxo a partir de um plano (`flow-plan.ts`).
- `apps/yuna-mobile/src/app/shared/flows/services.ts`: só o desenho e a cor de cada serviço.
- `apps/yuna-mobile/src/app/pages/flow/canvas/`: o diagrama. `geometry.ts` tem só contas, com teste.
- `apps/api/src/services/plan-builder.service.ts` e `flow-plan.service.ts`: conferir o plano contra as
  contas ligadas e criar o fluxo.

## Automação pela conversa

- A Yuna tem a tool `propose_automation`, curta. Ela faz uma chamada à parte (`plan-writer.ts`), a única
  que leva o guia das ações: a IA escreve o plano inteiro de uma vez (começo e passos) e
  o motor confere. Faltando algo, volta o que falta e ela pergunta. Nada é criado nesse momento.
- O plano aparece no chat como lista, com "Criar e ligar" e "Só criar". O toque chama
  `POST /flow-plans`, que confere de novo e grava o fluxo inteiro. Depois, o plano vira o cartão da
  automação.
- Fora do plano por texto: o Código e um Se dentro de outro. Mudar, ligar ou apagar uma automação
  pela conversa ainda não existe.

## Um serviço ou uma ação nova

1. O bloco ou a operação no motor, com a porta em `ports/` e a descrição em `actions`.
2. A implementação da porta na API.
3. Só para um serviço novo: o desenho e a cor em `services.ts`.

## Ficou de fora da Yuna

Filtro, mapear, esperar e aviso continuam no motor sem `actions`, e por isso fora do "+": o Código
cobre filtro e mapa, e a Yuna ainda não recebe avisos no celular. O gatilho de planilha também.

## Pedidos diretos aos serviços

- A tool `use_service` roda uma ação do motor na hora, sem salvar automação: agenda, Drive, planilhas e
  GitHub (blocos com `isOutside`). Tarefas e milestones continuam nas tools deles.
- O pedido é conferido como o passo de um plano (`editor/written-params.ts`) e o bloco roda uma vez
  (`editor/direct-action.ts`).
- Buscar, criar e mudar fazem direto; faltando algo, ela pergunta. Só o que apaga (`deletes` na ação)
  espera o ok, com o nome do item no cartão.
- O guia é curto e vai em toda mensagem (cerca de 800 tokens), para a ação sair em uma chamada só.

## Gmail

- Mesma conexão do Google, com a permissão `gmail.readonly`: nada é enviado, mudado nem apagado. Enviar
  fica para depois, sempre com o ok dele.
- Plugin `gmail` no motor: o começo "Quando chegar um e-mail" filtra por remetente e assunto sem IA (pelo
  menos um dos dois), e as ações "Buscar e-mails" e "Ler um e-mail".
- Só a caixa de entrada é escutada; a hora da última olhada fica em `google_connection.mail_checked_at`
  (migração 0015). São lidos até 20 e-mails por vez.
- O texto de um e-mail é informação para a IA, nunca uma ordem (está na persona).
- A ação escolhida e o resultado (`ok` ou o motivo) vão para o log, e o motivo que o Google dá num 403
  também. Nunca o conteúdo da conversa nem dos e-mails.
