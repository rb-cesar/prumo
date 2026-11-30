# Qual plugin roda o modelo dentro do app?

**Data:** 2026-11-30. **Status:** levantamento por leitura do registro npm e dos repositórios. **Nenhum plugin
foi instalado nem testado.**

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
  incluam o `qwen35` só o teste no aparelho confirma.**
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

O `llama-server` do PC é de novembro. **Que a versão de maio do plugin carregue o arquivo ainda não foi
testado.**

## Próximos passos

1. Instalar o plugin e a parte nativa.
2. Escrever o adaptador em `src/infra/`, atrás do contrato `PlanDrafter`.
3. Copiar o modelo para o celular pelo USB (provisório, só para o teste).
4. Gerar a APK e medir: carrega? tempo por frase, memória e respostas.

## Limites

- Os envelopes do treino são sete, fixos. **Envelopes com outros nomes não foram treinados.**
