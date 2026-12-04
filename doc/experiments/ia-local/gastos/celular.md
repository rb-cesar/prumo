# Teste no celular: o modelo sem treino dá conta no aparelho?

**Data:** 2026-11-28. **Status:** medido fora do app. Nada daqui entra no Prumo.

## Montagem

- **Aparelho:** Xiaomi POCO F5 (Snapdragon 7+ Gen 2, 8 GB), Android 15. Tela ligada, no cabo USB, sem
  economia de bateria.
- **Programa:** `llama-server` do `llama.cpp`, versão `b12816`, pacote pronto para Android, rodando em uma
  pasta temporária, com 4 threads (os núcleos mais fortes), só no processador.
- **Modelos:** `Qwen3.5-0.8B` de `ggml-org`, em `Q8_0` (834 MB) e `Q4_0` (563 MB), sem treino. Os três arquivos
  baixados tiveram o hash conferido com o da origem; os dois modelos foram conferidos de novo no celular.
- **Pedidos:** os mesmos do avaliador, com formato travado e sem modo de raciocínio.
- **Três situações:** o pedido com 6 exemplos (até 765 tokens) **lido do zero**; o mesmo pedido
  **reaproveitando a leitura** da parte que não muda; e um **pedido curto**, sem exemplos (até 361 tokens),
  lido do zero.

## Tempo por frase

| Modelo | Situação | Frases | Típico (mediana) | Pior | Lendo / escrevendo |
|---|---|---|---|---|---|
| `Q8_0` | com exemplos, do zero | 8 | 5,1 s | 6,3 s | 3,7 / 1,4 s |
| `Q8_0` | com exemplos, reaproveitando | 65 | **1,6 s** | 3,5 s | 0,3 / 1,3 s |
| `Q8_0` | curto, do zero | 8 | 4,1 s | 6,1 s | 1,8 / 2,3 s |
| `Q4_0` | com exemplos, do zero | 8 | 5,7 s | 7,0 s | 4,5 / 1,2 s |
| `Q4_0` | com exemplos, reaproveitando | 65 | **1,5 s** | 3,3 s | 0,3 / 1,2 s |
| `Q4_0` | curto, do zero | 8 | 4,3 s | 6,0 s | 2,1 / 2,2 s |

Nas 8 frases com reaproveitamento (`Q8_0`): mediana de 1,5 s e pior de 2,5 s.

## Acerto (65 frases, com exemplos)

| Onde | Certas | Erradas |
|---|---|---|
| Celular, `Q8_0` | 38 | 27 |
| Celular, `Q4_0` | 33 | 32 |
| PC, Ollama (várias rodadas) | 35 a 37 | 28 a 30 |

- O `Q8_0` no celular está **na mesma faixa do PC**: 38 contra 35 a 37 não é um ganho.
- O `Q4_0` **pareceu pior** e não foi mais rápido. É uma rodada de cada, e a variação no celular não foi medida.

## Memória e calor

- Memória do processo do `Q8_0`: **cerca de 1,7 GB** logo depois de carregar e 1,3 GB depois das frases. `Q4_0`:
  1,4 GB depois das frases. O número inclui partes do arquivo mapeadas na memória. Antes de começar, o
  aparelho tinha cerca de 2 GB disponíveis.
- Temperatura da bateria: 30 °C antes, **40,5 °C** no fim de toda a sequência. Carga: de 95% para 91%.

## Conclusões

1. **A velocidade permite o uso:** depois da primeira leitura, cada frase saiu em cerca de 1,5 s. Se isso é bom
   o bastante é decisão do dono.
2. **O reaproveitamento da leitura funciona com este modelo** e é o que mais pesa. Sem ele, são 5 a 6 s.
   *Ideia ainda não testada:* fazer a primeira leitura quando o chat é aberto, antes de a pessoa terminar de
   escrever.
3. **Usar o `Q8_0`.** O `Q4_0` não compensou.
4. **Sem exemplos, a resposta demorou mais a ser escrita** (2,3 s contra 1,3 s); a causa não foi investigada.
   Um modelo treinado precisa ser medido de novo.
5. A velocidade não é impedimento para **treinar este tamanho**. O acerto continua sendo.

## Limites

- **Fora do app:** o programa rodou pelo terminal. Dentro do Prumo, com o plugin, a memória se soma à do app e
  o Android pode tratar o processo de outro jeito.
- Uma rodada de cada. As situações "do zero" têm só 8 frases.
- Não foram medidos: o tempo para carregar o modelo, o uso prolongado, a bateria sem o cabo e a tela apagada.

## Como repetir

Os arquivos vão para uma pasta temporária do celular (`/data/local/tmp/`), o `llama-server` sobe com
`--host 127.0.0.1 -c 4096 -t 4 --parallel 1`, e `adb forward` liga a porta ao PC. Depois, na raiz do projeto:

```powershell
node doc/experiments/ia-local/gastos/avaliar.mjs modelo --servidor=http://127.0.0.1:18080 --rotulo=celular-q8
```

`--sem-cache`, `--curto` e `--amostra=8` reproduzem as outras situações. No fim, encerrar o servidor, apagar a
pasta e remover o túnel. Nesta rodada, a pasta e o túnel foram removidos.
