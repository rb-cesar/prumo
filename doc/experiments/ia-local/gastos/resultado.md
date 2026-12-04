# Prova de gastos: regras, modelo pequeno e exemplos parecidos

**Data:** 2026-11-27. **Status:** medida de partida, antes de qualquer treino. Nada daqui entra no app.

## Pergunta

Para entender **só gastos** (o que o chat faz hoje), quanto acerta cada arranjo, sem treinar nada?

## Montagem

- **Prova:** 65 frases em `frases.json`. **Todas escritas pelo assistente, nenhuma pelo dono do app.**
- **Regras:** o motor que está no app (`src/infra/rules-plan-drafter.ts`), carregado do código-fonte e não
  alterado por causa desta prova.
- **Modelo:** `qwen3.5:0.8b`, com as instruções de `instrucoes.txt` e **6 exemplos fixos**.
- **Exemplos parecidos:** o mesmo modelo e as mesmas instruções, trocando os 6 fixos pelos 6 mais parecidos de
  um banco de 66 (`exemplos.json`). A busca compara a **escrita** (trechos de três letras em comum), sem outro
  modelo. É uma forma simples de RAG.
- **Referência:** `qwen2.5:7b`, que não cabe no celular.
- **Formato travado**, temperatura zero, sem modo de raciocínio. As instruções **não foram ajustadas** para
  melhorar o resultado; as 10 frases de `ajuste` serviram só para testar o avaliador.
- A resposta passa pelo mesmo contrato do app (`parsePlanDraft`).

## Como cada frase é julgada

Só os **cartões** que apareceriam: quantidade, ordem, valor e envelope. A descrição não é julgada.

- **Certa:** os cartões saem como deveriam.
- **Incompleta:** falta um campo, e o cartão pediria à pessoa.
- **Errada:** veio valor ou envelope preenchido errado, ou há cartão a mais ou a menos.

## Resultados (65 frases)

| Arranjo | Certas | Incompletas | Erradas |
|---|---|---|---|
| Regras do app | 35 (54%) | 14 | 16 |
| Modelo 0,8 bi | 35 (54%) | 0 | 30 |
| Modelo 0,8 bi + exemplos parecidos | 36 (55%) | 2 | 27 |
| Referência 7 bi | **60 (92%)** | 0 | 5 |
| Referência 7 bi + exemplos parecidos | 54 (83%) | 0 | 11 |

**O modelo não responde sempre igual, mesmo com temperatura zero.** Em 2026-11-28, o arranjo "Modelo 0,8 bi"
foi repetido quatro vezes: a primeira deu 37 certas e 28 erradas; as três seguintes, 35 certas, 1 incompleta e
29 erradas. Três frases mudaram de resposta. A causa não foi investigada. A tabela é da primeira rodada; o
arquivo `resultado-prova-modelo-qwen3.5-0.8b.json` guarda a última. Os outros arranjos com modelo não foram
repetidos.

O teste no aparelho está em [celular.md](celular.md), e o primeiro treino em [treinado.md](treinado.md).

### O tipo de erro muda mais que o total

| Problema (por frase) | Regras | 0,8 bi | 0,8 bi + exemplos |
|---|---|---|---|
| Envelope preenchido errado | 0 | 17 | 17 |
| Valor preenchido errado | 0 | 2 | 0 |
| Cartão faltando | 14 | 10 | 7 |
| Cartão a mais | 2 | 2 | 3 |
| Envelope em branco (o cartão pede) | 12 | 0 | 2 |
| Valor em branco (o cartão pede) | 2 | 0 | 0 |

**Valor e envelope só são conferidos quando a quantidade de cartões bate.** Numa frase com cartão a mais ou a
menos, os campos não entram nesta tabela: o zero das regras não quer dizer que elas nunca preencham errado
(em "paguei 3 reais e 50 no pão", saíram dois cartões, de R$ 3 e de R$ 50).

- As **regras falham deixando de fazer**: não entendem a frase ou deixam o campo em branco.
- O **modelo pequeno falha preenchendo**: escolhe um envelope errado com a mesma cara de um certo (por exemplo,
  "sacolão" em Transporte). Quase nunca deixa em branco. Um cartão assim, sem outro aviso, nasce **marcado**.
- As regras foram pior em **números difíceis** (1 de 9) e no que está fora das listas de palavras.

## Conclusões

1. **A tarefa é viável para um modelo sem treino, quando ele é grande o bastante:** o de 7 bilhões acertou 92%
   com as mesmas instruções.
2. **O de 0,8 bilhão sem treino continua insuficiente** (54%), mesmo com a tarefa reduzida a gastos.
3. **Exemplos parecidos, buscados pela escrita, não ajudaram de forma visível** o modelo pequeno (uma frase a
   mais) e **pioraram** o de 7 bilhões. A causa não foi investigada. Uma busca por significado, que precisa de
   outro modelo, não foi testada.
4. Sobram para tentar com o modelo pequeno: **treino** e **código corrigindo o modelo** (por exemplo, no
   envelope). Nenhum dos dois foi medido aqui.

## Limites

- **A prova não é independente.** Quem a escreveu também escreveu as regras e o banco de exemplos. O motor de
  regras já existia e não mudou, mas o autor conhecia os pontos fracos dele. As frases reais do dono (campo
  `dono` de `frases.json`, ainda vazio) são a medida que vale.
- O envelope certo é um **julgamento do assistente** em vários casos; quando cabem duas respostas, as duas valem.
- São 65 frases: diferenças de uma a três frases não significam nada.
- A tabela traz uma rodada por arranjo.
- As conferências do app (outro dia, valor que ficou de fora) não entram na nota.

## Como repetir

Na raiz do projeto, com o Ollama ligado:

```powershell
node --test doc/experiments/ia-local/gastos/pontuar.test.mjs
node doc/experiments/ia-local/gastos/avaliar.mjs regras --detalhes
node doc/experiments/ia-local/gastos/avaliar.mjs modelo --detalhes
node doc/experiments/ia-local/gastos/avaliar.mjs exemplos --detalhes
```

Nesta rodada, o Ollama aberto no PC não enxergava os modelos de `D:\ollama\models`. Foi usada uma segunda
instância temporária, na porta 11435, com `OLLAMA_URL=http://127.0.0.1:11435` no avaliador.
