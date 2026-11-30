# Diário: a IA do chat

O caminho até um modelo treinado responder dentro do app, **na ordem em que as coisas aconteceram**, com as
falhas, as soluções e o ponto em que estávamos.

**Como ler e continuar este diário**

- Cada entrada mostra **o que se sabia naquela hora**. "Ainda não roda no celular" continua escrito assim,
  mesmo depois de rodar. O que mudar vira uma entrada nova, sem reescrever as antigas.
- As entradas de 26 a 30/11/2026 foram escritas **em 30/11, depois dos fatos**, a partir do histórico das
  conversas com o assistente e dos documentos de cada etapa.
- Os detalhes e os comandos de cada medição estão nos documentos apontados em cada entrada.

---

## 26/11: a ideia e o primeiro teste

### O que fizemos

- A ideia: falar com o app como numa conversa, e ele montar os registros para conferir.
- Pesamos um modelo grande em um servidor, que tem custo, contra um **modelo pequeno no próprio celular**.
  Ficamos com o do celular, e uma API de fora virou ideia distante.
- Teste no PC com o `qwen3.5:0.8b`, **sem treino**, em frases de vários tipos (gasto, entrada, pendência, meta
  e aporte). O `qwen2.5:7b`, que não cabe no celular, serviu de referência.

| Modelo | Prova 1 (30 frases) | Prova 2 (20 frases) |
|---|---|---|
| 0,8 bilhão | 16 | 8 |
| 7 bilhões (referência) | 27 | 17 |

- Decidimos o desenho: a IA só **interpreta**; o código confere, e só ele grava. A IA fica atrás de um
  contrato, para o motor poder ser trocado ([ADR 0004](../adr/0004-chat-com-ia.md)).
- Criamos a primeira *action*, `createExpense`, e o Chat entrou no app **com um motor de regras**, sem IA.

### Tropeço

- Com regras no código, os acertos subiram muito (29 de 30). **O número não valia como medida:** quem escreveu
  as regras foi quem escreveu as frases.

**Naquele momento:** o Chat foi instalado no celular **sem IA**. O modelo pequeno, sozinho, errava cerca de
metade, e ninguém sabia se ele rodaria no aparelho.

Detalhes: [primeiro experimento](../experiments/ia-local/resultado.md).

---

## 27/11: só gastos, regras, modelo e RAG

### O que fizemos

- Reduzimos a tarefa a **gastos** e montamos uma prova de 65 frases.
- Testamos um **RAG** simples: buscar, pela escrita, os 6 exemplos mais parecidos em um banco de 66.

| Quem respondeu | Certas | Incompletas | Erradas |
|---|---|---|---|
| Regras do app | 35 | 14 | 16 |
| 0,8 bilhão | 35 | 0 | 30 |
| 0,8 bilhão + RAG | 36 | 2 | 27 |
| 7 bilhões | 60 | 0 | 5 |
| 7 bilhões + RAG | 54 | 0 | 11 |

- Levantamos o que o treino exigiria e definimos a ordem: **velocidade no celular, treino e plugin**.

### Falha e solução

- **Falha:** o Ollama aberto no PC não enxergava os modelos de `D:\ollama\models`.
- **Solução:** uma segunda instância temporária, em outra porta (11435), sem mudar as configurações.

**Naquele momento:** o RAG pela escrita não ajudou de forma visível o modelo pequeno e piorou o grande. A
aposta passou a ser o **treino**. Nada tinha sido treinado.

Detalhes: [prova de gastos](../experiments/ia-local/gastos/resultado.md) e
[o que o treino exige](../experiments/ia-local/gastos/treino.md).

---

## 28/11: o celular aguenta?

### O que fizemos

- Antes de treinar, rodamos o modelo sem treino no POCO F5, **fora do app**, com o `llama-server` pelo USB.
  Se fosse lento demais, treinar aquele tamanho não faria sentido.
- Comparamos duas compactações.

| | `Q8_0` (834 MB) | `Q4_0` (563 MB) |
|---|---|---|
| Por frase, reaproveitando a leitura das instruções | 1,6 s | 1,5 s |
| Por frase, lendo tudo (com exemplos) | 5,1 s | 5,7 s |
| Acertos em 65 | 38 | 33 |

- Ficamos com o **`Q8_0`**: o outro pareceu errar mais, sem ganho claro de velocidade.

### Estranheza

- No PC, o mesmo arranjo, repetido quatro vezes com temperatura zero, deu 37 acertos na primeira e 35 nas
  outras. **A causa não foi investigada.** Lição: diferença de uma a três frases não quer dizer nada.

**Naquele momento:** a velocidade parecia viável, mas o modelo tinha rodado **só fora do app**. O plugin era a
maior incerteza.

Detalhes: [teste no celular](../experiments/ia-local/gastos/celular.md).

---

## 30/11, parte 1: o treino

### O que fizemos

- *Fine-tuning* com **LoRA** (biblioteca `peft`) no `Qwen3.5-0.8B`, na RTX 5050 de 8 GB.
- 4.000 frases de treino e 200 de validação, **geradas por programa**, com uma trava contra frase quase igual
  às das provas.
- Um ensaio curto antes do treino completo. As três falhas abaixo apareceram nele.

### Falha 1: uma camada não aceitava o LoRA

- **Erro:** `ValueError: Targeting a Conv1d with groups=6144 and rank 16`.
- **Causa:** entre as camadas escolhidas havia uma **convolução**, e não só camadas lineares.
- **Solução:** escolher pelo nome **só as camadas lineares de texto**.

### Falha 2: faltou memória na placa

- **Erro:** `CUDA out of memory`.
- **Solução, em dois passos:** recalcular as contas de cada camada em vez de guardá-las
  (*gradient checkpointing*) e juntar lotes menores até formar cada ajuste.

| No ensaio | Memória | Por ajuste |
|---|---|---|
| 2 frases por vez, ajuste a cada 8 | 8,8 GB (mais que a placa) | 4,9 a 5,7 s |
| **1 frase por vez, ajuste a cada 8** | **5,4 GB** | 4,7 a 4,9 s |

### Falha 3: a correção não tinha sido aplicada

- **O que houve:** a mudança da falha 2 foi feita por um programa chamado com `python3`, que neste PC é um
  atalho quebrado. Ele **não rodou**, e o teste seguinte usou **o código antigo**.
- **Solução:** editar o arquivo diretamente, repetir o teste e usar o Python do ambiente de treino.

### Resultado

O treino completo levou **77 minutos** e terminou às 8h47, usando até 7,2 GB.

| Na prova de 65, sem formato travado | Certas |
|---|---|
| Sem treino, pedido curto | 22 |
| Sem treino, com 6 exemplos | 41 |
| **Treinado, pedido curto** | **54** (3 incompletas, 8 erradas) |

- **A prova favorece o modelo:** o mesmo autor escreveu a prova e o vocabulário do treino. Nas 16 frases com
  gasto sem palavra conhecida, o ganho sobre o sem treino com exemplos foi pequeno (7 para 9).
- **A nota não vê a descrição**, e há erros nela: "camiseta" virou "Tênis", e algumas foram inventadas.
- Percebemos que o treino não tinha **frases grosseiras** e tinha pouca fala do dia a dia. Ficou combinada uma
  segunda rodada. As frases do dono, quando vierem, servem **só para a prova**.

**Naquele momento:** o modelo treinado existia **só no PC**, em um formato que o celular não usava. O app
continuava com as regras.

Detalhes: [primeiro treino](../experiments/ia-local/gastos/treinado.md).

---

## 30/11, parte 2: preparar o modelo para o celular

### Falha 4: juntar o treino estragou parte do modelo

- **O que houve:** o treino salva só as peças novas. Ao juntá-las ao modelo e regravar tudo, **15 pesos se
  perderam** e **36 foram salvos com menos precisão**.
- **Como apareceu:** comparando o resultado com o original, **peso por peso**. O programa não deu erro.
- **Solução:** partir do arquivo original e trocar **só os 186 pesos treinados**. As 65 respostas continuaram
  iguais.

### Alerta: avisos na compactação

- **O que houve:** a conversão para `Q8_0` mostrou avisos de conta, como
  `RuntimeWarning: overflow encountered in divide`.
- **O que fizemos:** comparamos com o arquivo oficial. Mesmas peças e formatos, nenhum valor inválido. Na prova
  no PC, o treinado manteve **54**; sem treino, no mesmo programa, eram 37 com exemplos.

### Falha 5: o plugin e o arquivo

- Descartamos o `llama-cpp-capacitor`, o mais baixado dos dois, porque **não reconhecia a arquitetura** do
  modelo (`qwen35`).
- Escolhemos o `@cantoo/capacitor-llama`, **pouco usado**. Ele não tratava uma parte extra do modelo (`mtp`).
- **Solução:** converter de novo com `--no-mtp`. O arquivo ficou com 812 MB e a prova continuou em 54.

### Falha 6: a instalação

- **O pacote para computador** que o plugin pede não era necessário: ficou de fora com um `override` do pnpm.
- **A parte nativa** não foi baixada, porque o pnpm bloqueia o script de instalação. Ele foi rodado à mão.
  **Uma instalação nova precisa repetir isso.**

### Ligação com o app

- A IA entrou atrás do mesmo contrato das regras, e só na APK de teste (`VITE_CHAT_ENGINE=modelo`).
- No PC, o código do app montou **o mesmo texto do treino nas 65 frases** e fez 54 acertos.
- A APK passou de 14,5 para 37,7 MB, sem o modelo.

**Naquele momento:** tudo conferido no PC, mas o modelo **ainda não tinha rodado dentro do app no celular**.

Detalhes: [plugin](../experiments/ia-local/gastos/plugin.md).

---

## 30/11, parte 3: o teste dentro do app

### Falha 7: o modelo não carregou

- **Erro na tela:** `Failed to initialize context: result is null`. No registro do Android, só
  `unable to load model`.
- **A dificuldade:** no código Android do plugin, o registro detalhado do motor está desligado.
- **Como achamos a causa:** comparamos os nomes das peças no arquivo do modelo com os nomes que existem dentro
  da biblioteca do plugin. Faltavam dois: `attn_qkv_gate` e `ssm_beta_alpha`.
- **Causa:** o conversor, mais novo, **junta** dois pares de peças. O motor do plugin, mais antigo, espera as
  quatro **separadas**.
- **Solução:** separar de volta as linhas de cada par, sem treinar nem converter de novo. Escrevemos o teste
  antes do código ([separar.mjs](../experiments/ia-local/gastos/treino/separar.mjs)) e conferimos o arquivo
  byte a byte: de 284 para 320 peças, **nenhum número mudou**.
- **Por que o PC não avisou:** o `llama.cpp` usado no PC era mais novo que o de dentro do plugin.

### Resultado

**Funcionou.** A primeira frase levou 5,6 s, com o carregamento. Depois passamos as 65 pela tela do Chat, sem
confirmar nenhum gasto.

| No POCO F5, dentro do app | Medida |
|---|---|
| Acertos | **54 certas, 3 incompletas, 8 erradas**, as mesmas falhas do PC |
| Tempo por frase | mediana de 2,9 s (de 2,3 a 4,8 s) |
| Memória do app | de cerca de 170 MB para 1,9 GB ao carregar, e 1,2 GB no fim |
| Temperatura da bateria | de 34,5 para 39 °C |

**Naquele momento:** a IA respondia **dentro do app**, na APK de teste. Em aberto:

- o app **relê as instruções a cada frase** (cerca de 1,8 s), sem o reaproveitamento visto em 28/11;
- falta saber como ela se sai com **as frases do dono**;
- falta a segunda rodada de treino, com mais vocabulário, gírias, fala do dia a dia e frases grosseiras;
- não foram testados o app em segundo plano, o gasto de bateria nem a primeira frase depois de reiniciar o
  celular.

---

## O que levamos até aqui (30/11)

- **Conferir no mesmo motor que vai rodar.** Passar no PC, ou fora do app, não garantiu abrir no plugin.
- **Depois de cada transformação no modelo, comparar e repetir a prova.** A perda de pesos não deu erro.
- **Antes de confiar em um teste, confirmar que a mudança foi aplicada.**
- **Prova escrita por quem escreveu o treino ou as regras favorece o resultado.** O número que vai valer vem de
  frases de outra pessoa.
