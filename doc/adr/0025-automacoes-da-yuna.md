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
  toque para Abrir ou Apagar e dois para abrir. Executar pinta o caminho de verde com a contagem de
  itens. O nome e apagar a automação ficam no toque sobre o título.
- O diagrama é um desenho só: quem sente os dedos é a área toda, e o que se move anda por
  `transform` na thread de interface (reanimated), sem refazer a tela. Os fios são SVG
  (`react-native-svg`).

## Onde cada coisa mora (`apps/yuna-mobile/src`)

- `app/shared/flows/catalog.ts`: o que aparece no "+".
- `app/shared/flows/fields/`: os campos de cada serviço, um arquivo por serviço. A tela só conhece o
  contrato de `field-spec.ts`.
- `app/shared/flows/diagram-steps.ts`: pôr, ligar, ordenar e tirar passos.
- `app/pages/flow/canvas/`: o diagrama. `geometry.ts` tem só contas, com teste.
- `app/pages/{automations,flow,flow-step,integrations}`: as quatro telas.
- `queries/flow.queries.ts` e `queries/connection.queries.ts`: o que se pede à API.

## Um serviço ou uma ação nova

1. O bloco ou a operação no motor (`packages/trama-engine/src/plugins`), com a porta em `ports/`.
2. A implementação da porta na API.
3. Uma linha em `catalog.ts` e os campos em `fields/`.

## Ficou de fora da Yuna

Filtro, mapear, esperar e aviso continuam no motor, sem entrada no "+": o Código cobre filtro e
mapa, e a Yuna ainda não recebe avisos no celular. O gatilho de planilha também não aparece.
