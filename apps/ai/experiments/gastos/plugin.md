# Qual plugin roda o modelo dentro do app?

**Data:** 2026-11-30. **Status:** escolhido, instalado e **testado no POCO F5**, onde o modelo treinado
responde dentro do app. O levantamento abaixo foi feito antes, só por leitura do registro npm e dos repositórios.

## O que o app precisa

Carregar o nosso GGUF (arquitetura **`qwen35`**) no Android arm64, aceitar o texto da conversa exatamente como
no treino, travar o formato da resposta e funcionar sem internet.

## Candidatos

| | `llama-cpp-capacitor` | `@cantoo/capacitor-llama` |
|---|---|---|
| Versão atual no npm | 0.1.5 (há 0.2.x fora da marca `latest`) | 0.1.6 |
| Licença | MIT | MIT |
| Downloads na semana de 23 a 29/11 | 2.264 | 70 |
| Estrelas no GitHub | 7 | 5 |
| Capacitor pedido | 8 ou mais novo | 6 ou mais novo |
| Parte nativa | vem no pacote | baixada do GitHub após a instalação, com hash conferido |
| **Conhece `qwen35`** | **não**, na 0.1.5 e na 0.2.2 (a lista para em `qwen3`) | **sim** |

O `@elizaos/capacitor-llama`, que também apareceu na busca, só reaproveita o `llama-cpp-capacitor`.

**Escolha: `@cantoo/capacitor-llama` 0.1.6**, por ser o único dos dois que conhece a arquitetura do modelo. É um
pacote **pouco usado**.

## O que se sabe do escolhido

- Os fontes do `llama.cpp` dele receberam o `qwen35` em 2026-05-12. Os binários do Android
  (`capllama-android-jni-libs.zip`, **8,6 MB**, versão `v0.0.3` das publicações) são de 2026-07-13. **Que eles
  incluam o `qwen35` só o teste no aparelho confirma.** (Confirmado no teste, abaixo.)
- O pedido aceita o texto pronto (`prompt`), então o app pode montar a conversa **igual à do treino**. Aceita
  `json_schema` e `grammar` para travar o formato.
- O `AndroidManifest.xml` do pacote tem 82 bytes, sem espaço para pedir permissões.
- `minSdk` 24 e Java 21, compatíveis com o projeto.
- Declara duas dependências: `@wllama/wllama` (versão para navegador, 9,8 MB descompactada) e
  `node-llama-cpp` (versão para computador). A segunda traz binários de computador de **centenas de MB** como
  opcionais. O app Android não precisa dela: a ideia é removê-la com um `override` do pnpm. **Não testado.**

## O arquivo do modelo precisou mudar

O `qwen35` desse plugin **não trata o bloco extra `mtp`** (nos fontes do modelo não há `nextn`), e o arquivo
convertido o tinha. A conversão foi refeita com `--no-mtp`:

- `D:\ia\prumo-treino\gguf\prumo-gastos-1-sem-mtp-Q8_0.gguf`, **812 MB**;
- os 284 tensores que ficaram são idênticos aos do arquivo anterior;
- na prova, no `llama-server` do PC: **54 certas, 3 incompletas, 8 erradas**, com as mesmas 11 falhas.

O `llama-server` do PC é de novembro. **A versão do plugin não abriu esse arquivo**, por outra diferença.

### Segunda mudança: dois pares de pesos separados

No celular, o carregamento falhou em cerca de 2 s com `unable to load model`. O plugin não repassa o motivo
(o registro detalhado está desligado no código Android dele). A causa saiu da comparação entre os nomes do
arquivo e os que a biblioteca nativa conhece: o conversor novo **junta** dois pares de pesos
(`attn_qkv_gate` e `ssm_beta_alpha`), e o `llama.cpp` do plugin só conhece **os quatro separados**.

A correção separa as linhas de volta, sem converter de novo e sem mudar nenhum número
([separar.mjs](../../../../apps/ai/treino/celular/separar.mjs), com teste):

```powershell
node apps/ai/treino/celular/escrever-modelo-celular.mjs D:/ia/prumo-treino/gguf/prumo-gastos-1-sem-mtp-Q8_0.gguf D:/ia/prumo-treino/gguf/prumo-gastos-1-celular-Q8_0.gguf
```

Sai `prumo-gastos-1-celular-Q8_0.gguf`, o **arquivo que vai para o celular**: de 284 para 320 tensores, com os
mesmos metadados e os mesmos bytes, conferidos peça por peça. **O `llama-server` do PC não foi testado com
ele.** Um treino novo precisa passar por esse mesmo passo.

## Instalado e ligado ao app (2026-11-30)

- **Instalação:** o `override` do pnpm funcionou: entraram só o plugin e o `@wllama/wllama`.
- **Parte nativa:** o pnpm bloqueia o script de instalação do plugin, e ele foi rodado uma vez, à mão. **Uma
  instalação nova do projeto precisa repetir**, na pasta do pacote, em um terminal que tenha `unzip` (Git
  Bash): `node install/download-native-artifacts.js` em `apps/mobile/node_modules/@cantoo/capacitor-llama`.
- Os binários arm64 contêm o nome `qwen35`. A APK passou de 14,5 MB para **37,7 MB**, sem o modelo.
- **Permissões:** o manifesto do plugin não declara nada.
- **Código:** `src/infra/model-plan-drafter.ts` (texto, formato e contrato), `llama-engine.ts` (plugin) e
  `chat-engine.ts` (qual motor). Conferido no PC, com o código do app falando com o `llama-server`: **o mesmo
  texto do treino nas 65 frases** e **54 certas**.
- **O modelo só entra na APK de teste.** Sem a variável, o Chat continua com as regras. Na APK de teste, o Chat
  diz que a IA está respondendo, mostra o tempo e, se falhar, o motivo. Não há volta automática para as regras.

```powershell
$env:VITE_CHAT_ENGINE = 'modelo'; pnpm build
```

```powershell
pnpm --filter @prumo/mobile exec cap sync android
```

Depois, a APK é gerada pelo Gradle como de costume. **Para voltar à APK normal, apagar a variável e repetir.**

### Colocar o modelo no celular (provisório, só APK de depuração)

Precisa de cerca de 1,7 GB livres durante a cópia.

```powershell
adb push D:/ia/prumo-treino/gguf/prumo-gastos-1-celular-Q8_0.gguf /data/local/tmp/prumo-gastos.gguf
```

```powershell
adb shell run-as app.prumo cp /data/local/tmp/prumo-gastos.gguf files/prumo-gastos.gguf
```

```powershell
adb shell rm /data/local/tmp/prumo-gastos.gguf
```

## Teste no aparelho (2026-11-30)

POCO F5 (8 GB), Android 15, APK de teste, 4 threads. A prova das 65 frases foi passada **pela tela do Chat**,
sem confirmar nenhum plano; o texto devolvido pelo plugin foi corrigido com o código do app e o mesmo
corretor do PC.

**Acerto: 54 certas, 3 incompletas, 8 erradas.** São **as mesmas 11 falhas** do PC.

| Tempo por frase, nas 65 (do toque em Enviar à resposta do plugin) | Segundos |
|---|---|
| Mediana | 2,9 |
| 90% das frases em até | 3,8 |
| Menor e maior | 2,3 e 4,8 |
| Lendo o texto (mediana) | 1,8 |
| Escrevendo a resposta (mediana) | 1,1 |

- **Primeira frase:** 5,6 s, com o carregamento do modelo (cerca de 2,7 s). O arquivo tinha acabado de ser
  copiado: **depois de reiniciar o celular pode ser mais lento** (não medido).
- **A leitura não é reaproveitada.** Em cada frase o plugin avisa que não consegue apagar só parte do que já leu
  (modelo híbrido) e relê o pedido inteiro, cerca de 350 tokens. No PC isso era reaproveitado. É onde há mais
  tempo para ganhar; **não se testou como.**
- **Memória do app (PSS):** de cerca de 170 MB, sem o modelo, para **1,9 GB** logo depois de carregar e
  **1,2 GB** ao fim das 65 frases. O app não caiu.
- **Aquecimento:** a bateria foi de 34,5 °C, antes da primeira frase, a 39 °C no fim.
- **Formato travado:** funcionou nas 65, sem resposta inválida nem cortada.

### Não testado

- Se o Android mantém o app aberto em segundo plano, ou com outros apps pesados abertos.
- Gasto de bateria (o celular estava carregando pelo USB).
- Outros aparelhos, principalmente com menos memória.
- Gravar um plano feito pela IA (o caminho de gravação é o mesmo das regras).

## Limites

- Os envelopes do treino são sete, fixos. **Envelopes com outros nomes não foram treinados.**
