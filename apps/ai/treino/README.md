# Treino da IA

O código que o painel (`../painel`) chama. Os relatos e os resultados guardados estão em `doc/experiments/ia-local`.

| Pasta | O que tem |
|---|---|
| `gerador/` | as frases de treino geradas por programa |
| `modelo/` | o Python: treinar, responder e juntar |
| `prova/` | os casos, a pontuação e os programas que dão a nota |
| `celular/` | o arquivo do modelo para o celular e o histórico de pedidos tirado dele |
| `primeiro/` | o primeiro experimento, com as regras sem IA |

## Como o código se divide

Um papel por arquivo. Quem calcula não lê arquivo nem chama rede, e o que varia chega de fora:

- **Notas:** `nota-*.mjs` julga e resume; `modelos.mjs` tem quem responde (llama-server, Ollama ou respostas
  gravadas), todos com a mesma forma; `avaliar-*.mjs` só lê as opções e junta as peças.
- **Gerador:** `gerar.mjs` recebe o sorteio (`sorteio.mjs`); `mistura.mjs` diz a proporção das frases e
  `montar.mjs` junta cada uma.
- **Python:** `laco.py` recebe o modelo, o otimizador e como salvar; `treinar.py` os monta. `conversas.py` prepara os
  lotes e `pesos.py` cuida dos arquivos de pesos.

Os testes rodam com `pnpm --filter @prumo/ai test`. Os comandos partem da raiz do projeto.

## Pesquisar, mudar e apagar

O modelo que está em uso só cria. O novo precisa ser treinado a partir do original, com os dados de `--crud`:

```bash
node apps/ai/treino/gerador/escrever-dados.mjs D:/ia/prumo-treino/dados-crud --crud
node apps/ai/treino/prova/avaliar-chat.mjs --conjunto=crud --servidor=http://127.0.0.1:18080
node apps/ai/treino/prova/avaliar-chat.mjs --conjunto=prova --crud --servidor=http://127.0.0.1:18080
```

No painel, é a caixa "CRUD" do ensaio e do treino. A API ainda não usa essas ações.
