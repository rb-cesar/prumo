# O que o treino exige

**Levantado em 2026-11-27.** Só leitura: nada foi baixado nem instalado. As versões e os tamanhos mudam com o tempo.

## O PC

| Item | O que há |
|---|---|
| Placa de vídeo | RTX 5050 Laptop, 8 GB (driver 596.08) |
| Python | 3.14 e 3.11; também há `uv` e `pyenv` |
| Bibliotecas de treino no Python 3.11 | nenhuma |
| WSL | só o do Docker, sem uma distribuição Linux de uso geral |
| Espaço livre | `D:` 36 GB; `C:` 20 GB |

## Confirmado nas páginas

- **Licença:** `Qwen/Qwen3.5-0.8B` é Apache 2.0, e o cartão cita ajuste para uma tarefa como uso previsto.
  Os pesos para treino têm **1,75 GB**. O arquivo que o Ollama tem no PC é compactado, para uso; o treino parte
  dos pesos originais.
- **Memória:** o guia da Unsloth indica **cerca de 3 GB** de memória de vídeo para o treino leve (LoRA, em
  bf16) do modelo de 0,8 bilhão. A placa tem 8 GB.
- O mesmo guia **não recomenda o treino compactado em 4 bits (QLoRA)** no Qwen3.5, pede o `transformers` 5 e
  avisa que o treino pode ser lento.
- Ele alerta que um modelo exportado que piora em outro programa costuma estar com o **modelo de conversa
  diferente do usado no treino**.
- **Conversão:** o conversor atual do `llama.cpp` registra a arquitetura do Qwen3.5. Houve uma falha com a
  versão só de texto, registrada como resolvida em março.
- **Arquivos prontos** em `ggml-org/Qwen3.5-0.8B-GGUF`: `Q8_0` com **834 MB** e `Q4_0` com **563 MB**.
- **Android:** a versão `b12816` do `llama.cpp` tem o pacote pronto `llama-b12816-bin-android-arm64.tar.gz`,
  com **83 MB**.

## Confirmado treinando ([treinado.md](treinado.md))

- O treino com `transformers` + `peft` **direto no Windows funciona** com este modelo: 4.000 frases, 2 voltas,
  **77 minutos** na RTX 5050. Em 2026-11-30.
- Sem as bibliotecas aceleradoras `causal_conv1d` e `flash-linear-attention`, o `transformers` usa uma versão
  mais lenta. No ensaio, 2 frases por vez gastaram mais que os 8 GB da placa; com **uma por vez** e cálculo
  refeito por camada, coube.

- **O modelo treinado, convertido e compactado em `Q8_0`, mantém o acerto** na prova, medido no PC.

## Ainda não confirmado (só testando)

- **Velocidade e memória no celular:** medidas fora do app em 2026-11-28 ([celular.md](celular.md)): cerca de
  1,5 s por frase depois da primeira leitura. O uso prolongado e o aquecimento ainda não.
- **O plugin para usar o modelo dentro do app.** Existem pelo menos dois para Capacitor, de terceiros:
  `llama-cpp-capacitor` (licença MIT; a versão 0.1.5 pede Capacitor 8 ou mais novo) e
  `@cantoo/capacitor-llama` (pequeno; declara formato travado por JSON Schema; licença não conferida). A
  maturidade de nenhum dos dois foi avaliada. **É a maior incerteza.**

A comparação dos plugins feita em 2026-11-30 está em [plugin.md](plugin.md).

## Ordem recomendada

1. **Feito ([celular.md](celular.md)).** **Testar no celular o modelo pronto, sem treino**, fora do app, com o pacote do `llama.cpp` pelo USB. O
   treino não muda o tamanho do modelo: se ele for lento demais, treinar este tamanho perde o sentido. Medir com
   o pedido atual e com um curto, já que um modelo treinado pode dispensar os exemplos.
2. **Treinar no PC** e passar o modelo convertido pela prova.
3. **Escolher e testar o plugin** dentro do app.

## O que seria baixado

Cada item só com autorização.

### Etapa 1: teste no celular

| Arquivo | De onde | Tamanho |
|---|---|---|
| `llama-b12816-bin-android-arm64.tar.gz` | GitHub, `ggml-org/llama.cpp` | 83 MB |
| `Qwen3.5-0.8B-Q8_0.gguf` | Hugging Face, `ggml-org` | 834 MB |
| `Qwen3.5-0.8B-Q4_0.gguf` | Hugging Face, `ggml-org` | 563 MB |

Total: cerca de **1,5 GB**. Os arquivos vão para uma pasta temporária do celular e são apagados no fim.

### Etapa 2: treino

| Item | De onde | Tamanho |
|---|---|---|
| PyTorch 2.9.1 com CUDA 12.8, para Windows e Python 3.11 | `download.pytorch.org` | 2,86 GB (consultado no servidor) |
| Pesos de `Qwen/Qwen3.5-0.8B` | Hugging Face | 1,75 GB |
| `transformers`, `peft`, `datasets`, `accelerate` e dependências | PyPI | não medido; estimativa de algumas centenas de MB |
| Conversor do `llama.cpp` | GitHub | não medido |

Reservar **cerca de 12 GB** em `D:` (estimativa, com o que se instala e o que o treino gera). Ambiente,
caches (`UV_CACHE_DIR`, `HF_HOME`) e resultados ficam em `D:`, **fora do repositório**, porque `C:` tem pouco
espaço.

## Escolhas propostas

- **`Qwen/Qwen3.5-0.8B`** (a versão já ajustada para conversar), e não a `-Base`. Por padrão ela responde sem
  o modo de raciocínio. Não foi conferido que é a mesma que o Ollama usa.
- **Sem Unsloth no começo:** `transformers` + `peft`, que mostram cada passo. Reavaliar se falhar ou ficar
  lento demais.
- **Dados de treino separados da prova**, com a mesma trava automática contra repetição que os exemplos têm.

## Fontes

- [Guia de ajuste do Qwen3.5 (Unsloth)](https://unsloth.ai/docs/models/qwen3.5/fine-tune)
- [Qwen/Qwen3.5-0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) e [os arquivos](https://huggingface.co/Qwen/Qwen3.5-0.8B/tree/main)
- [llama.cpp, problema 20116](https://github.com/ggml-org/llama.cpp/issues/20116) e [o conversor](https://raw.githubusercontent.com/ggml-org/llama.cpp/master/conversion/qwen.py)
- [ggml-org/Qwen3.5-0.8B-GGUF](https://huggingface.co/ggml-org/Qwen3.5-0.8B-GGUF/tree/main)
- [Versões do llama.cpp](https://github.com/ggml-org/llama.cpp/releases)
- [llama-cpp-capacitor](https://registry.npmjs.org/llama-cpp-capacitor) e [capacitor-llama](https://github.com/cantoo-scribe/capacitor-llama)

## Os dados do treino do `prumo-chat` (2026-12-02)

O gerador (`treino/gerar.mjs`) agora faz gasto, tarefa e o que não cria nada. Cada exemplo diz em que dia a
frase foi escrita (um dia qualquer de 2026 a 2028); a mensagem da pessoa é `Hoje é quarta-feira, 2 de
dezembro de 2026.` e, na linha de baixo, a frase. O texto da data é o mesmo do app (um teste do app confere).

| Arquivo | O que tem |
|---|---|
| `calendario.mjs` | datas: o texto de "hoje", dias até uma sexta, um dia 20, um 25/12 |
| `prazos.mjs` | os jeitos de dizer quando (amanhã, sexta, dia 20, daqui a 10 dias, 18h, "6 da tarde", vago) com os dias e a hora certos |
| `tarefas.mjs`, `vocabulario-tarefas.mjs` | tarefa com verbo, só a ação, compromisso ("dentista sexta", "tenho reunião"), pagar e receber com valor, vários prazos, **o que já foi feito** ("joguei LOL ontem", "já liguei para o banco") e **o que já entrou** ("recebi 500 de salário", "vendi a bicicleta por 200"), que saem com `done` verdadeiro |
| `gastos.mjs` | os gastos de antes, sem mudança |
| `nao-cria.mjs` | pergunta, cumprimento, apagar ou mudar o que está no app, quanto a pessoa tem, guardar, meta, o que não aconteceu |
| `ruido.mjs` | gíria (pra, hj, vc), erro de digitação e, em outro ponto, frase sem acento |

**O jeito de escrever dele.** As 19 frases reais do dono (30/11/2026) mostraram o estilo do dia a dia, e o
gerador ganhou frases **novas** nesse estilo, sem copiar as dele: rotina (orar, ler, lanchar, passear com o
cachorro, jogar videogame, alongar), bichos e bicicleta no gasto (ração, remédio do cachorro, câmara da
bicicleta, sem envelope), "irei/pretendo/devo", "me custou", "só hoje", prazos como "pela manhã", "durante a
tarde", "no próximo mês", "por volta das 17h", "após às 16h45", "16h00", "ontem e hoje" (concluída sem um dia só),
vírgulas em volta do prazo ("Amanhã, às 17h30, tenho…") e um fato antes da tarefa ("o carro quebrou, amanhã vou
chamar o técnico"), que não vira item. Cerca de 20% das frases usam algum desses jeitos.

Proporção em 8.000 frases: cerca de 46% dos itens são gasto, 44% tarefa (16% delas já concluídas) e 10% não
criam nada; 28% das frases têm mais de um item. Cada item tem também `done` (nulo fora da tarefa). `escrever-dados.mjs <pasta> [quantidade]` grava `treino.jsonl` (padrão 8.000) e
`validacao.jsonl` (300). Os testes conferem, entre outros, que o dia da semana, o dia do mês e a hora ditos
batem com os `days` e `time` esperados.

A trava contra cópia subiu de 0,95 para **0,8** de semelhança (`LEAK_THRESHOLD`): frase gerada parecida demais com
uma frase de prova, com as 19 do dono ou com um caso de `prova-chat.mjs` é descartada. O vocabulário do gerador
foi inspirado nas 19 frases do dono (marmita, pet, bicicleta, oração), então **as palavras se repetem**: a prova
do dono mede o jeito de dizer, não palavras inéditas.

## A prova do `prumo-chat` (2026-12-02)

| Arquivo | O que faz |
|---|---|
| `prova-chat.mjs` | 151 casos escritos à mão, à parte do gerador, cada um com o dia em que a frase foi escrita (virada de ano, fevereiro bissexto, sexta-feira, "dia 20") e o prazo esperado **como data** |
| `pontuar-chat.mjs` | converte a data em dias a partir de hoje e nota **campo a campo**: ação, dias, hora, valor, sentido, já feita (tarefa); valor e envelope (gasto) |
| `avaliar-chat.mjs` | roda um conjunto: `prova`, `dono` ou `gastos` (as 65 frases antigas de gasto, só nos cartões de gasto, para não regredir) |
| `prova-chat.test.mjs` | confere que o dia da semana e o dia do mês ditos na frase batem com a data esperada |

As 19 frases reais do dono, com o gabarito que ele corrigiu, ficam **fora do repositório**, em
`D:/ia/prumo-treino/pedidos/gabarito-dono.json`; o gerador lê esse arquivo só para não copiá-las, e o resultado
dessa prova também é gravado fora (`D:/ia/prumo-treino/medicao`).

```powershell
node doc/experiments/ia-local/gastos/avaliar-chat.mjs --conjunto=prova --exportar=D:/ia/prumo-treino/medicao/pedidos-chat-prova.json
python doc/experiments/ia-local/gastos/treino/responder.py --modelo D:/ia/prumo-treino/modelo [--adaptador PASTA] --pedidos D:/ia/prumo-treino/medicao/pedidos-chat-prova.json --saida D:/ia/prumo-treino/medicao/respostas-chat-X-prova.json
node doc/experiments/ia-local/gastos/avaliar-chat.mjs --conjunto=prova --respostas=D:/ia/prumo-treino/medicao/respostas-chat-X-prova.json --rotulo=X --detalhes
```

Com um `llama-server` no ar, `--servidor=http://127.0.0.1:18080` pergunta direto, com o formato travado como no app.
