# Diário: a IA do chat

O caminho até um modelo treinado responder dentro do app, **na ordem em que as coisas aconteceram**, com as
falhas, as soluções e o ponto em que estávamos.

**Como ler e continuar este diário**

- Cada entrada mostra **o que se sabia naquela hora**. "Ainda não roda no celular" continua escrito assim,
  mesmo depois de rodar. O que mudar vira uma entrada nova, sem reescrever as antigas.
- Os blocos **Detalhe técnico** trazem o que é preciso para uma pessoa, ou uma IA, entender e refazer cada
  solução.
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

#### Detalhe técnico

- **Contrato do motor** (`src/infra/plan-drafter.ts`): `draftPlan({ phrase, today, envelopeNames })` devolve um
  valor ainda **não confiável**. Quem valida é `parsePlanDraft`; resposta fora do formato não vira cartão.
- Valores em centavos (`amountInCents`). O que o motor não sabe fica `null`, e o cartão pede à pessoa.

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

#### Detalhe técnico

- **Busca do RAG** (`similarity`, em `pontuar.mjs`): texto em minúsculas, sem acentos e com todo número
  trocado por `0`; compara a contagem de **trechos de três letras** das duas frases. Não usa modelo de busca.
- Nas chamadas ao modelo: resposta travada no desenho do plano, temperatura 0, sem modo de raciocínio.

### Falha e solução

- **Falha:** o Ollama aberto no PC não enxergava os modelos de `D:\ollama\models`.
- **Solução:** uma segunda instância temporária, em outra porta (11435), sem mudar as configurações.

#### Detalhe técnico

Instância temporária, e o avaliador apontado para ela:

```bash
OLLAMA_HOST=127.0.0.1:11435 OLLAMA_MODELS='D:\ollama\models' ollama serve
OLLAMA_URL=http://127.0.0.1:11435 node apps/ai/treino/prova/avaliar-gastos.mjs modelo --detalhes
```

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

#### Detalhe técnico

- `llama-server` do `llama.cpp` `b12816` para Android arm64, em `/data/local/tmp/`, com
  `--host 127.0.0.1 -c 4096 -t 4 --parallel 1`. O PC falava com ele por `adb forward`.
- **Reaproveitar a leitura:** as instruções e os exemplos, no começo do pedido, não são processados de novo na
  frase seguinte. No avaliador, `--sem-cache` desliga isso.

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

#### Detalhe técnico: a montagem do treino ([treinar.py](../../apps/ai/treino/modelo/treinar.py))

- **LoRA:** posto `r=16`, `lora_alpha=32`, `lora_dropout=0.05`. Aprendem 10.822.656 de 863.808.576 parâmetros
  (1,25%). Modelo carregado em `bfloat16`.
- **O que é cobrado:** só a resposta. Os *tokens* do pedido recebem o alvo `-100`, que o cálculo do erro ignora.
- **Mesmo texto no treino e no uso** (`comum.py`): `apply_chat_template` com `add_generation_prompt=True` e
  `enable_thinking=False`; a resposta termina em `<|im_end|>`.
- **Ajuste:** `AdamW`, taxa `2e-4`, `weight_decay=0.01`, norma do gradiente limitada a 1,0. A taxa sobe nos
  primeiros 5% e desce em curva de cosseno até zero.
- **Dados:** gerador com semente fixa (`gerar.mjs`; semente 20261130 em `escrever-dados.mjs`), que descarta
  frase com semelhança maior que 0,95 com alguma frase medida (as de `ajuste`, `prova` e `dono`).

### Falha 1: uma camada não aceitava o LoRA

- **Erro:** `ValueError: Targeting a Conv1d with groups=6144 and rank 16`.
- **Causa:** entre as camadas escolhidas havia uma **convolução**, e não só camadas lineares.
- **Solução:** escolher pelo nome **só as camadas lineares de texto**.

#### Detalhe técnico

- **Filtro que falhou** (`target_modules`, largo demais, porque pegava tudo dentro dos três blocos):
  `model\.language_model\.layers\.\d+\.(linear_attn|mlp|self_attn)\.\w+`
- O modelo é **híbrido**: parte das camadas usa `linear_attn`, que tem uma convolução, e parte usa
  `self_attn`. O `peft` só aceita LoRA em convolução quando o posto (16) é divisível por `groups` (6144).
- **Filtro corrigido** (`TEXT_LAYERS`, em [comum.py](../../apps/ai/treino/modelo/comum.py)), com os
  nomes escritos um a um:
  - `linear_attn`: `in_proj_qkv`, `in_proj_z`, `in_proj_b`, `in_proj_a`, `out_proj`;
  - `self_attn`: `q_proj`, `k_proj`, `v_proj`, `o_proj`;
  - `mlp`: `gate_proj`, `up_proj`, `down_proj`.

### Falha 2: faltou memória na placa

- **Erro:** `CUDA out of memory`.
- **Solução, em dois passos:** recalcular as contas de cada camada em vez de guardá-las
  (*gradient checkpointing*) e juntar lotes menores até formar cada ajuste.

| No ensaio | Memória | Por ajuste |
|---|---|---|
| 2 frases por vez, ajuste a cada 8 | 8,8 GB (mais que a placa) | 4,9 a 5,7 s |
| **1 frase por vez, ajuste a cada 8** | **5,4 GB** | 4,7 a 4,9 s |

#### Detalhe técnico

- **Ponto de partida:** `--lote 8`. O erro: `Tried to allocate 40.00 MiB. GPU 0 has a total capacity of
  7.96 GiB of which 0 bytes is free`.
- A pilha do erro passava por `torch_chunk_gated_delta_rule`, a conta da `linear_attn` na versão em Python do
  `transformers`, usada quando as bibliotecas aceleradoras não estão instaladas.
- **No código:**
  - `base_model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})`;
  - `base_model.enable_input_require_grads()`, antes do `get_peft_model`;
  - `use_cache=False` em cada chamada do modelo;
  - **acumulação:** para cada lote, `loss / acumula` e `backward()`; só depois de `acumula` lotes vêm o
    `optimizer.step()` e o `zero_grad()`.
- **Configuração final:** `--lote 1 --acumula 8 --epocas 2`, ou seja, 8 frases por ajuste e 1.000 ajustes.
- **Como medir antes de gastar horas:** `--passos 4` faz um ensaio e mostra memória e segundos por ajuste.

### Falha 3: a correção não tinha sido aplicada

- **O que houve:** a mudança da falha 2 foi feita por um programa chamado com `python3`, que neste PC é um
  atalho quebrado. Ele **não rodou**, e o teste seguinte usou **o código antigo**.
- **Solução:** editar o arquivo diretamente, repetir o teste e usar o Python do ambiente de treino.

#### Detalhe técnico

- A edição foi mandada como `python3 - <<'EOF' ...`, e o treino vinha na **linha seguinte, sem `&&`**. Por isso,
  a falha da edição não impediu o treino de rodar.
- O aviso apareceu no começo de uma saída longa: `No global/local python version has been set yet` (do
  `pyenv`). O resto parecia um teste normal, de novo com erro de memória.
- **Regra para repetir:** usar `D:/ia/prumo-treino/venv/Scripts/python.exe` e encadear com `&&` os comandos que
  dependem um do outro.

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

#### Detalhe técnico ([juntar.py](../../apps/ai/treino/modelo/juntar.py))

1. Carregar o modelo, aplicar o adaptador com `PeftModel.from_pretrained` e juntar com `merge_and_unload()`.
2. Ler o `safetensors` **original** com `safe_open`.
3. Trocar só os pesos cujo nome casa com `TEXT_LAYERS` + `\.weight`, convertendo cada um para o **tipo que o
   peso original tinha**.
4. **Parar** se nenhum nome casar ou se algum peso escolhido não tiver mudado.
5. Gravar com os metadados originais e copiar os outros arquivos do modelo como estavam.

São 186 pesos trocados, de 488.

### Alerta: avisos na compactação

- **O que houve:** a conversão para `Q8_0` mostrou avisos de conta, como
  `RuntimeWarning: overflow encountered in divide`.
- **O que fizemos:** comparamos com o arquivo oficial. Mesmas peças e formatos, nenhum valor inválido. Na prova
  no PC, o treinado manteve **54**; sem treino, no mesmo programa, eram 37 com exemplos.

#### Detalhe técnico

- **Conversão:** `convert_hf_to_gguf.py <pasta do modelo juntado> --outfile <arquivo> --outtype q8_0`, do
  `llama.cpp` `b12816`.
- **Comparação com o `Q8_0` oficial:** os mesmos 299 tensores, com os mesmos tipos e formas, e nenhum valor
  inválido. Mudaram os 150 tensores treinados (no máximo 4,6% do maior valor de cada um). Outros 9 (`ssm_a`)
  diferem só por arredondamento. A parte `mtp` ficou igual.
- **Conversa:** o `llama-server` montou o mesmo texto e os mesmos *tokens* do treino nas 65 frases.

### Falha 5: o plugin e o arquivo

- Descartamos o `llama-cpp-capacitor`, o mais baixado dos dois, porque **não reconhecia a arquitetura** do
  modelo (`qwen35`).
- Escolhemos o `@cantoo/capacitor-llama`, **pouco usado**. Ele não tratava uma parte extra do modelo (`mtp`).
- **Solução:** converter de novo com `--no-mtp`. O arquivo ficou com 812 MB e a prova continuou em 54.

#### Detalhe técnico

- `mtp` (*multi-token prediction*) é um bloco extra, que o arquivo guarda com nomes `nextn`. Nos fontes do
  modelo dentro do plugin não há `nextn`.
- Mesmo comando de conversão, com `--no-mtp`: o arquivo passou a ter 284 tensores, idênticos aos
  correspondentes do arquivo anterior.

### Falha 6: a instalação

- **O pacote para computador** que o plugin pede não era necessário: ficou de fora com um `override` do pnpm.
- **A parte nativa** não foi baixada, porque o pnpm bloqueia o script de instalação. Ele foi rodado à mão.
  **Uma instalação nova precisa repetir isso.**

#### Detalhe técnico

No `package.json`, para o pnpm não instalar o pacote de computador:

```json
"pnpm": { "overrides": { "@cantoo/capacitor-llama>node-llama-cpp": "-" } }
```

A parte nativa, na pasta `node_modules/@cantoo/capacitor-llama`, em um terminal com `unzip` (Git Bash):

```bash
node install/download-native-artifacts.js
```

### Ligação com o app

- A IA entrou atrás do mesmo contrato das regras, e só na APK de teste (`VITE_CHAT_ENGINE=modelo`).
- No PC, o código do app montou **o mesmo texto do treino nas 65 frases** e fez 54 acertos.
- A APK passou de 14,5 para 37,7 MB, sem o modelo.

#### Detalhe técnico

- **Peças:** [model-plan-drafter.ts](../../src/infra/model-plan-drafter.ts) (regra pura: texto, formato da
  resposta e contrato), [llama-engine.ts](../../src/infra/llama-engine.ts) (borda: plugin) e
  [chat-engine.ts](../../src/infra/chat-engine.ts) (escolha do motor).
- **Texto enviado**, montado à mão para ser igual ao do treino:
  `<|im_start|>system\n{instruções}<|im_end|>\n<|im_start|>user\n{frase}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`.
  Marcas `<|...|>` escritas pela pessoa são retiradas da frase.
- **Formato travado:** um JSON Schema com 1 a 6 itens; `envelopeName` só aceita um envelope que existe, ou
  `null`. O modelo responde em reais, e o app converte para centavos.
- **Parâmetros:** `n_ctx` 2048, 4 *threads*, `use_mmap`, temperatura 0, `top_k` 1, `n_predict` 600, parada em
  `<|im_end|>`.
- **Carregamento:** o modelo é carregado uma vez, no primeiro pedido; se falhar, o pedido seguinte tenta de
  novo.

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
  antes do código ([separar.mjs](../../apps/ai/treino/celular/separar.mjs)) e conferimos o arquivo
  byte a byte: de 284 para 320 peças, **nenhum número mudou**.
- **Por que o PC não avisou:** o `llama.cpp` usado no PC era mais novo que o de dentro do plugin.

#### Detalhe técnico

**1. Registro do Android** (`adb logcat`, filtrado pelo processo do app): a biblioteca nativa carregava, e cerca
de 1,7 s depois vinha o erro, sem o motivo. Em `CapacitorLlama.java`, o `toggleNativeLog` está comentado.

```text
CAPLLAMA_ANDROID_JNI: JNI_OnLoad: Successfully initialized
RNLlama : loadModel:251 unable to load model: /data/data/app.prumo/files/prumo-gastos.gguf
```

**2. Diagnóstico:** ler o cabeçalho do GGUF (chaves e nomes de tensores) e procurar cada nome dentro de
`libcapllama_jni_v8_2_dotprod_i8mm.so`, a biblioteca que o aparelho carregou. Os nomes aparecem nela como
texto, no formato `blk.%d.<nome>`. O nome do pré-tokenizador, `qwen35`, estava lá.

**3. Confirmação:** em `conversion/qwen.py` do conversor, `_merge_shared_input` faz
`torch.cat([primeira, segunda], dim=0)`, só nas camadas de `linear_attn`.

**4. Separação**, com as linhas na ordem em que foram empilhadas:

| Peça junta | Largura × linhas | Primeira parte | Segunda parte |
|---|---|---|---|
| `attn_qkv_gate` | 1024 × 8192 | `attn_qkv`: 6144 linhas | `attn_gate`: 2048 (`ssm.inner_size`) |
| `ssm_beta_alpha` | 1024 × 32 | `ssm_beta`: 16 linhas | `ssm_alpha`: 16 (`ssm.group_count`) |

- **Por que não perde nada:** os tensores são `Q8_0`, em blocos de 32 valores (34 bytes). Uma linha de 1.024
  valores ocupa blocos inteiros (1.088 bytes), então cortar entre linhas é só dividir os bytes.
- São 18 camadas com os dois pares: **36 peças juntas viraram 72**, e o total foi de 284 para 320.
- Ao regravar, os metadados vão byte a byte, e as posições dos dados são recalculadas, alinhadas em 32 bytes.
- Dividir `ssm_beta_alpha` ao meio **vale porque este modelo tem 16 de cada**. Outro tamanho de modelo precisa
  ser conferido.
- O arquivo tem uma chave que o plugin não conhece (`attention.recurrent_layers`), e carregou mesmo assim.

**5. Gerar e copiar o arquivo** (o app precisa ser uma versão de depuração, por causa do `run-as`):

```bash
node apps/ai/treino/celular/escrever-modelo-celular.mjs <sem-mtp.gguf> <celular.gguf>
adb push <celular.gguf> /data/local/tmp/prumo-gastos.gguf
adb shell run-as app.prumo cp /data/local/tmp/prumo-gastos.gguf files/prumo-gastos.gguf
adb shell run-as app.prumo sha256sum files/prumo-gastos.gguf
adb shell rm /data/local/tmp/prumo-gastos.gguf
```

### Resultado

**Funcionou.** A primeira frase levou 5,6 s, com o carregamento. Depois passamos as 65 pela tela do Chat, sem
confirmar nenhum gasto.

| No POCO F5, dentro do app | Medida |
|---|---|
| Acertos | **54 certas, 3 incompletas, 8 erradas**, as mesmas falhas do PC |
| Tempo por frase | mediana de 2,9 s (de 2,3 a 4,8 s) |
| Memória do app | de cerca de 170 MB para 1,9 GB ao carregar, e 1,2 GB no fim |
| Temperatura da bateria | de 34,5 para 39 °C |

#### Detalhe técnico: como as 65 frases foram medidas no celular

- **Controle da tela**, sem capturas: na APK de depuração, `adb forward` para o soquete
  `webview_devtools_remote_<pid>` e o protocolo do DevTools do Chrome (`Runtime.evaluate`). Cada frase foi
  escrita e enviada numa tela de Chat limpa.
- **Resposta crua:** a página teve `window.androidBridge.onmessage` envolvido para guardar o retorno do método
  `completion` do plugin, com os tempos de leitura e de escrita.
- **Correção:** o texto guardado passou pelo `createModelPlanDrafter`, pelo `parsePlanDraft` e pelo `judge` do
  `pontuar.mjs`.
- **Releitura:** o plugin registra `Partial cache removal failed (likely hybrid/recurrent model), doing full
  cache clear`.
- Os programas dessa medição eram **temporários e não foram guardados** no repositório.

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

---

## 02 e 03/12: o treino do `prumo-chat`

- Antes do treino completo fizemos um ensaio curto: 6,3 s por passo e 8,1 GB, no limite da placa de 8 GB. A
  previsão foi de cerca de 3h30.
- **Falha:** depois de pouco mais de cem passos, o passo ficou cada vez mais lento, até cerca de 24 s. A placa
  encheu e o Windows passou a usar a RAM como extensão (cerca de 15 GB), com o PC acima de 90% de uso. O ensaio
  era curto demais para mostrar isso.
- O dono decidiu deixar acabar. Levou **13h19**. O modelo da 1ª volta foi copiado antes de a 2ª sobrescrever.
- **Resultado:** na prova nova, de 24 para **137 de 151**; nas 19 frases do dono, de 2 para **18**; nas 65 de
  gasto, 57. Depois de juntar, converter e compactar, o placar no `llama-server` do PC foi o mesmo.
- O que mais erra é a conta de "dia 10", "dia 5".

**Naquele momento:** o `prumo-chat` existe como arquivo no PC, mas ainda não rodou no celular nem no app. O
próximo script de treino será planejado com o dono antes de rodar (memória, salvamentos, retomada). O
`treinar.py` ganhou `--continuar` e um ajuste de memória, ainda sem teste.

---

## 03/12: primeiro teste do `prumo-chat` no app

- O app rodou no navegador do PC com o modelo no `llama-server`.
- **Falha:** "Gastei 300 reais em bebidas" virou um gasto chamado **"Café"**, em Restaurantes. A palavra
  "bebida" não aparece nenhuma vez nos 8.000 exemplos de treino. A prova também não tinha esse caso.
- Em frases parecidas, "refrigerante" caiu em Moradia; "brinquedos" e "perfume" mantiveram o nome.

**Naquele momento:** a correção ficou guardada para o próximo treino (palavras gerais no gerador). Falta o dono
decidir o envelope de "bebidas". Antes disso, vem um refactor no app.

---

## 22 e 23/12: ferramentas de treino

Entrada escrita em 23/12, a partir dos commits e das conversas. O chat passou a falar com a API e o app mudou
muito nesse período: ver o [diário do app](app-e-tramaflow.md).

### O que fizemos

- Um **painel local** para lançar e acompanhar o treino, em oito etapas, com as frases vindas do chat.
- O código de treino saiu de `doc/experiments` para `apps/ai/treino`, um papel por arquivo.
- Gerador de frases e prova de 52 casos para **pesquisar, mudar e apagar**, no formato que o dono aprovou.

### Falha e solução

- **Falha:** o treino enchia a RAM e a memória da placa e travava o PC.
- **Solução:** teto de memória da placa (o menor entre 7,2 GB e o livre menos 0,5 GB), vigia de RAM, salvamento
  a cada 200 passos, **Pausar** e **Continuar**, e pausa em vez de erro quando a memória não basta.

**Naquele momento:** nada disso rodou na placa do dono. O Python reorganizado e o painel foram testados com
bibliotecas e programas simulados, e o modelo de pesquisar, mudar e apagar **não foi treinado**.

---

## 23/12: a IA sem depender só do celular

### O que fizemos

- Pesquisar, editar e excluir pelo chat, primeiro por regras, sem treino novo.
- A IA do Workers AI (Gemma) **só entende a frase**; o Prumo busca, mostra e confirma, e só ele grava. Se a IA
  falhar, respondem as regras ([ADR 0015](../adr/0015-ia-do-chat-no-workers-ai.md)).
- Como o `prumo-chat` não roda no Workers AI, foi preparado um **túnel** para o `llama-server` do notebook.
- **Gravar áudio** no chat: o Whisper transcreve, o texto vai para a caixa e a pessoa envia.

### Onde paramos

- O túnel está criado do lado do Cloudflare. Falta ligar o PC, e o caminho inteiro não foi testado.
- A gravação de áudio está no APK, sem teste no celular.
- O chat ainda não cria milestone, faz uma mudança por frase e, em "paguei a conta X", cria um registro novo em
  vez de concluir o que existe.
