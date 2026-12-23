# Treino da IA

O código que o painel (`../painel`) chama. Os relatos e os resultados guardados estão em `doc/experiments/ia-local`.

| Pasta | O que tem |
|---|---|
| `gerador/` | as frases de treino geradas por programa |
| `modelo/` | o Python: treinar, responder e juntar |
| `prova/` | os casos, a pontuação e os programas que dão a nota |
| `celular/` | o arquivo do modelo para o celular e o histórico de pedidos tirado dele |
| `primeiro/` | o primeiro experimento, com as regras sem IA |

Os testes rodam com `pnpm --filter @prumo/ai test`. Os comandos partem da raiz do projeto.
