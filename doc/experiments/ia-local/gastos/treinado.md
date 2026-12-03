# Primeiro treino: o fine-tuning melhora o modelo pequeno?

**Data:** 2026-11-30. **Status:** medido no PC, fora do app. Nada daqui entra no Prumo.

## Montagem

- **Modelo:** `Qwen/Qwen3.5-0.8B` (pesos originais), com **LoRA** pela biblioteca `peft`: posto 16, só nas
  camadas lineares de texto (a convolução de `linear_attn` e a parte de imagem ficaram como vieram). Aprendem
  10,8 milhões de parâmetros, **1,25%** do total.
- **Dados:** 4.000 frases de treino e 200 de validação, **geradas por programa** (`treino/gerar.mjs`), com as
  instruções de `instrucoes.txt` e **sem exemplos** no pedido. Uma trava descarta frase quase igual a uma
  medida.
- **Treino:** 2 voltas, 1.000 ajustes de 8 frases (uma por vez na placa), taxa 2e-4. RTX 5050 Laptop de 8 GB:
  **77 minutos**, cerca de 4,6 s por ajuste, até 7,2 GB de memória reservada.
- **Erro na validação:** 0,0039 depois da 1ª volta e 0,0022 depois da 2ª. As frases de validação saem do mesmo
  gerador, então isso não mede o acerto fora dele.
- **Resultado do treino:** peças de 43 MB em `D:\ia\prumo-treino\saida\gastos-1`, fora do repositório.

## Prova (65 frases)

Os três arranjos rodaram no mesmo programa (`treino/responder.py`, com `transformers`), **sem formato
travado**.

| Arranjo | Certas | Incompletas | Erradas |
|---|---|---|---|
| Sem treino, pedido curto (o mesmo do treinado) | 22 (34%) | 0 | 43 |
| Sem treino, com 6 exemplos | 41 (63%) | 0 | 24 |
| **Treinado, pedido curto** | **54 (83%)** | 3 | 8 |

- Contra o sem treino **com exemplos**, o treino consertou 15 frases e quebrou 2.
- **Estes números não se comparam direto** com os de [resultado.md](resultado.md) e [celular.md](celular.md),
  que usam o modelo compactado, outro programa e formato travado. Lá, o mesmo modelo sem treino fez de 35 a 38
  com exemplos; aqui fez 41. A causa da diferença não foi investigada. Como referência, o de 7 bilhões fez 60
  no Ollama.

| Problema (por frase) | Sem treino, curto | Sem treino, exemplos | Treinado |
|---|---|---|---|
| Envelope preenchido errado | 17 | 16 | **4** |
| Valor preenchido errado | 1 | 2 | **0** |
| Cartão faltando | 16 | 5 | 4 |
| Cartão a mais | 5 | 2 | **0** |
| Envelope em branco | 0 | 0 | 3 |
| Resposta inválida | 5 | 0 | **0** |

Valor e envelope só são conferidos quando a quantidade de cartões bate.

| Grupo | Sem treino, curto | Sem treino, exemplos | Treinado |
|---|---|---|---|
| simples | 5/16 | 9/16 | 14/16 |
| fala solta | 3/10 | 6/10 | 8/10 |
| vários | 4/9 | 5/9 | 6/9 |
| falta informação | 0/7 | 5/7 | 5/7 |
| números difíceis | 2/9 | 4/9 | 7/9 |
| não é gasto | 8/12 | 10/12 | **12/12** |
| misturado | 0/2 | 2/2 | 2/2 |

## O quanto o número favorece o modelo

A prova e o vocabulário de treino têm o **mesmo autor** (o assistente). A prova não foi reaberta durante a
escrita do gerador, mas várias palavras se repetem ("sacolão", "hortifruti", "lava-rápido"). A trava só impede
frase quase igual, não palavra igual.

As frases com gasto foram separadas por usarem ou não **alguma palavra do que se comprou** presente no
vocabulário de treino (contagem automática, aproximada):

| Frases | Quantas | Sem treino, curto | Sem treino, exemplos | Treinado |
|---|---|---|---|---|
| Gasto com palavra do vocabulário | 37 | 12 | 24 (65%) | 33 (89%) |
| Gasto sem nenhuma palavra do vocabulário | 16 | 2 | 7 (44%) | 9 (56%) |
| Sem gasto a registrar | 12 | 8 | 10 | 12 |

**O ganho se concentra nas palavras que o treino viu.** Fora delas, o treinado ainda supera muito o mesmo
pedido curto sem treino (9 contra 2), mas fica perto do sem treino com exemplos (9 contra 7, o que em 16 frases
não significa nada). Os grupos são pequenos, e o grupo sem palavra conhecida já era mais difícil antes do
treino. Com as palavras de outra pessoa, o acerto pode ficar bem abaixo de 83%.

## Erros que restam no treinado

- **Gasto que sumiu:** "renovou o app de música, 21,90", "tive que desembolsar 320 pro encanador", "a conta deu
  180 mas minha parte foi 45" e, em "hoje foi 8 de pão 24 de uber e 60 no barbeiro", só saiu um cartão.
- **Envelope errado:** pipoca e açaí em Mercado; "um dinheiro no shopping" em Mercado; "100 numas coisas" em
  Transporte.

## Fora da nota: a descrição

A nota não julga a descrição, e há erros nela, que apareceriam no cartão:

- "comprei uma camiseta por 59,90" virou **"Tênis"**;
- "gastei um dinheiro no shopping" virou "Supermercado", e "saquei e gastei 100 numas coisas" virou "Corrida":
  **descrições inventadas**;
- "fralda" virou "Falda".

O trecho de origem de todos os 74 itens está na frase.

## Conclusões

1. **O treino leve funciona neste PC, no Windows, e melhora claramente o modelo** em relação ao mesmo pedido
   sem treino.
2. **Ainda não dá para dizer que o acerto é de 83% no uso real.** O número vem de uma prova que não é
   independente.
3. **Os dados de treino precisam de vocabulário bem mais variado**, além de gírias, fala encurtada, correções
   e frases grosseiras.
4. A descrição precisa passar a ser conferida, ao menos para pegar a inventada.

## Preparação para converter

O treino salva só as peças novas; o conversor precisa do modelo completo. `treino/juntar.py` parte do arquivo
original e troca **os 186 pesos treinados** (de 488). Conferido peso por peso: nada mais mudou. O modelo
juntado deu as **mesmas respostas nas 65 frases** (54 certas, 3 incompletas, 8 erradas).

A primeira tentativa regravava o modelo inteiro pelo `transformers`. A conferência mostrou que assim se
perdiam os 15 pesos da parte `mtp`, que ele não carrega, e que 36 pesos eram salvos com menos precisão.

```powershell
python doc/experiments/ia-local/gastos/treino/juntar.py --modelo D:/ia/prumo-treino/modelo --adaptador D:/ia/prumo-treino/saida/gastos-1 --saida D:/ia/prumo-treino/saida/gastos-1-completo
```

## Conversão para o formato do celular

Conversor do `llama.cpp` `b12816`, direto para `Q8_0`:
`D:\ia\prumo-treino\gguf\prumo-gastos-1-Q8_0.gguf`, **834 MB**. Funcionou com o `torch` 2.9.1 e o
`transformers` 5.24.1 já instalados, embora a lista do conversor peça outras versões.

```powershell
python D:/ia/prumo-treino/conversor/convert_hf_to_gguf.py D:/ia/prumo-treino/saida/gastos-1-completo --outfile D:/ia/prumo-treino/gguf/prumo-gastos-1-Q8_0.gguf --outtype q8_0
```

- **Integridade:** a compactação emitiu três avisos de conta numérica. Comparado com o `Q8_0` oficial sem
  treino: os mesmos 299 tensores, com os mesmos tipos e formas, nenhum valor inválido. Mudaram os **150
  tensores treinados** (os 186 pesos, com 36 pares juntados pelo conversor), no máximo 4,6% do maior valor de
  cada um. Outros 9 (`ssm_a`) diferem só por arredondamento (1 em 10 milhões). A parte `mtp` ficou igual.
- **Conversa:** o `llama-server` monta **o mesmo texto e os mesmos tokens do treino** nas 65 frases.

### Prova no `llama-server`, no PC

`llama-b12816-bin-win-cpu-x64`, só no processador, 4 threads, `Q8_0`.

| Arranjo | Certas | Incompletas | Erradas | Mediana por frase no PC |
|---|---|---|---|---|
| Sem treino (arquivo oficial), curto, formato travado | 25 | 0 | 40 | 1,7 s |
| Sem treino (arquivo oficial), com exemplos, formato travado | 37 | 1 | 27 | 1,0 s |
| **Treinado, curto, formato travado** | **54** | 3 | 8 | 0,9 s |
| Treinado, curto, sem trava | 54 | 3 | 8 | 0,9 s |

- **A conversão e a compactação não mudaram o resultado:** as 11 falhas têm os mesmos cartões da medida feita
  no `transformers`, com e sem formato travado.
- Aqui a comparação é direta: **de 37 para 54** no mesmo programa e na mesma compactação.
- Os tempos são do PC e **não valem para o celular**. Os valores sem treino dependem do reaproveitamento da
  leitura e não foram repetidos.

## Limites

- Uma rodada de treino e uma de prova por arranjo.
- Os envelopes são sempre os mesmos sete: **envelopes criados pela pessoa não foram treinados nem medidos**.
- **O modelo treinado ainda não rodou no celular**, nem dentro do app.
- A segunda rodada não deve ser montada a partir dos erros listados aqui: a prova perderia o valor. Frases do
  dono (campo `dono` de `frases.json`) são a medida que falta.

## Como repetir

Ambiente em `D:\ia\prumo-treino` (versões em `treino/requirements.txt`). Na raiz do projeto, com o Python
desse ambiente no lugar de `python`:

```powershell
node doc/experiments/ia-local/gastos/treino/escrever-dados.mjs D:/ia/prumo-treino/dados
```

```powershell
python doc/experiments/ia-local/gastos/treino/treinar.py --modelo D:/ia/prumo-treino/modelo --dados D:/ia/prumo-treino/dados --saida D:/ia/prumo-treino/saida/gastos-2 --epocas 2 --lote 1 --acumula 8
```

```powershell
node doc/experiments/ia-local/gastos/avaliar.mjs modelo --curto --exportar=D:/ia/prumo-treino/medicao/pedidos-curtos.json
```

```powershell
python doc/experiments/ia-local/gastos/treino/responder.py --modelo D:/ia/prumo-treino/modelo --adaptador D:/ia/prumo-treino/saida/gastos-2 --pedidos D:/ia/prumo-treino/medicao/pedidos-curtos.json --saida D:/ia/prumo-treino/medicao/respostas-treinado.json
```

```powershell
node doc/experiments/ia-local/gastos/avaliar.mjs modelo --curto --respostas=D:/ia/prumo-treino/medicao/respostas-treinado.json --rotulo=treinado-2 --detalhes
```

O arranjo sem treino com exemplos usa os pedidos exportados sem `--curto`. Uma rodada nova deve usar **outra
pasta de saída**, para não sobrescrever a anterior.

# Treino do `prumo-chat` (2026-12-02 a 03): gasto e tarefa

## Montagem

- **Dados:** 8.000 frases de treino e 300 de validação, geradas por programa, com a data de hoje no pedido.
- **Treino:** LoRA como no primeiro, 2 voltas, 2.000 ajustes de 8 frases, taxa 2e-4.
- **Duração:** **13h19** (798,8 min), e não as cerca de 2h30 a 3h30 previstas. O passo foi de 6,5 s para cerca
  de 24 s: a placa encheu e o Windows passou a usar a RAM (cerca de 15 GB), medido nos contadores do Windows.
- **Erro na validação:** 0,0046 depois da 1ª volta e 0,0015 depois da 2ª.
- Peças em `D:/ia/prumo-treino/saida/chat-1`; a cópia da 1ª volta em `chat-1-volta1`.

## Prova

Certas por conjunto. As três primeiras linhas rodaram no `transformers`, sem formato travado; a última, no
`llama-server` do PC, com o arquivo convertido e o formato travado.

| Arranjo | Prova (151) | Frases do dono (19) | Gasto antigo (65) |
|---|---|---|---|
| Sem treino | 24 | 2 | 18 |
| Treinado, 1ª volta | 131 | 18 | 56 |
| Treinado, 2ª volta | 137 | 18 | 57 |
| **2ª volta, `Q8_0`, formato travado** | **137** | **18** | **57** |

O modelo anterior (`prumo-gastos-1`, só gasto, instruções antigas) fez 54 nas 65.

Por campo, na 2ª volta: nas tarefas, ação 121/123, **dias 111/121**, hora 120/121, valor, sentido e já feita
121/121; no gasto, ação 21/22, valor e envelope 21/21; no que não cria, 19/19.

## Erros que restam

- **"dia N" é o principal:** 8 dos 10 erros de dias na prova são conta de dia do mês ("pagar o IPTU dia 10",
  "reunião dia 10", "aluguel dia 5"). Os outros 2 são escrita abreviada ("amnh", "dps de amanha").
- **Gasto lido como tarefa:** "marmita 22", "o netflix veio 55,90", "renovou o app de música, 21,90".
- **O contrário:** "pago 200 de internet dia 20 e 90 de luz dia 25" virou dois gastos já feitos.
- **Envelope:** pipoca e açaí continuam em Mercado.

## Arquivos

`D:/ia/prumo-treino/gguf/prumo-chat-sem-mtp-Q8_0.gguf` (medido no PC) e `prumo-chat-celular-Q8_0.gguf`
(o do celular, 320 tensores). A conversão deu os mesmos três avisos numéricos do primeiro treino, e o placar
não mudou.

## Limites

- A prova e o gerador têm o mesmo autor, e o vocabulário do gerador foi inspirado nas 19 frases do dono: os
  números **não dizem** o acerto com palavras ou jeitos novos.
- O conjunto do dono é pequeno.
- **O `prumo-chat` não rodou no celular**, e o app ainda procura o arquivo do modelo anterior.
