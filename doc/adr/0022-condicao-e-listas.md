# 0022 — Condição e listas

- **Data:** 2026-12-24
- **Status:** aceito
- **Referências:** ADRs 0017 e 0021

## Decisão

- **Condição** é um Node sem código, com duas saídas, "Sim" e "Não". A pessoa escolhe o dado, a comparação e o
  valor num formulário. Os dados passam como chegaram.
- O passo guarda a saída por onde seguiu; o outro caminho é descartado, como no `null` de um Node.
- Um campo vazio só é "vazio" e "diferente de". Textos se comparam sem olhar maiúsculas.
- **Lista** é um tipo de dado. Cada item é um valor simples ou uma linha deles, com nome ou em ordem; nada
  dentro de célula.
- **Filter** fica só com os itens que passam numa comparação. **Map** monta cada item de novo, escolhendo
  colunas, nomes e o que vai em cada uma. Os dois devolvem a lista no mesmo campo, junto do resto da entrada.
- No editor, o Filter não filtra o exemplo, para as colunas não sumirem. No teste e no fluxo, filtra.
- Ordenar, limitar e somar ficam no código do Node.
- Sem migração: `flow_steps.port` já aceitava `yes` e `no`.

## Limites

- Uma comparação por Condição. Para juntar duas, ligam-se duas em seguida.
- Um fluxo com Condição, Filter, Map ou lista pede o app novo.

## Planilhas: várias linhas

- "Adicionar várias linhas" leva a lista inteira num pedido só ao Google: entram todas ou nenhuma. Até 500.
- Item com nomes vai para a coluna de mesmo título; planilha sem títulos os ganha na primeira linha. Item em
  ordem (`[]`) ou simples vai como está. Um nome sem coluna é erro, e nada é escrito.

## Planilhas: Trigger

- "Todo dia, num horário, trazer as linhas": lê uma planilha criada pelo Prumo (`drive.file`, ADR 0021) só
  nessa hora. A leitura é o primeiro passo da execução, então dá para tentar de novo.
- Cada linha vira um item pelos títulos da primeira; `dd/mm/aaaa` volta a ser data. Até 500 linhas.
- No editor, o exemplo do Trigger são as primeiras linhas de verdade, e não vai para o desenho guardado.

## Para cada item

- Não há Node "For each" genérico: cada plugin tem a sua Action, na sua pasta. Planilhas já tem "Adicionar
  várias linhas"; Tarefa ganha "Criar uma para cada item" e GitHub "Criar issues de uma lista".
- Dois modos. **No fim, de uma vez** (o inicial): prepara a lista toda e age uma vez. **A cada item**: age em
  cada um; a falha de um não para os outros, o histórico diz quais falharam e tentar de novo não repete os
  feitos.
- Tarefa de uma vez: entram todas ou nenhuma, até 200. GitHub de uma vez: uma issue só, com uma linha por item
  (até 200), porque o GitHub não cria várias; a cada item: uma issue por item, até 30.
- O ok é um só, nos dois modos, dizendo quantos e quais.
