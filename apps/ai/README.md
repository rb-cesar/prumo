# IA do chat

É o `llama-server` do llama.cpp com o modelo treinado. A API do Prumo é a única que fala com ele (ADR 0011).

## No PC

Coloque o arquivo do modelo aqui com o nome `prumo.gguf` e rode, nesta pasta:

```bash
docker build -t prumo-ai .
docker run --rm -p 8080:8080 -e AI_API_KEY=uma-chave-qualquer prumo-ai
```

Sem Docker, o mesmo com o `llama-server` instalado:

```bash
llama-server --model prumo.gguf --port 8080 --ctx-size 4096 --api-key uma-chave-qualquer
```

Em `apps/api/.env`:

```
AI_URL=http://127.0.0.1:8080
AI_API_KEY=uma-chave-qualquer
```

Sem `AI_URL`, o chat usa só as regras. Com ela, a API tenta a IA e volta para as regras se ela falhar ou passar de
`AI_TIMEOUT_MS`.

## Painel de treino

Uma página local para lançar o treino no PC e acompanhar. Na raiz do projeto:

```bash
pnpm install
pnpm ai:painel
```

Abra `http://127.0.0.1:4310`. Só o próprio PC alcança o painel, e ele só roda os comandos fixos de
`painel/server/domain/pipeline.ts`.

| Run | O que faz |
|---|---|
| Ensaio | gera as frases e treina 10 passos, para ver velocidade e memória. Não salva o modelo |
| Treino completo | gera as frases, treina 2 voltas e passa a prova. Não troca o modelo em uso |

Cada run fica em `D:/ia/prumo-treino/runs/<data>-<tipo>`, com o registro, as frases, as peças treinadas e a
nota. Fechar o painel para o run. Juntar e converter o modelo ainda é à mão
(`doc/experiments/ia-local/gastos/treinado.md`).

Se as pastas forem outras, crie `apps/ai/.env`:

```
PRUMO_TREINO=D:/ia/prumo-treino
PRUMO_PYTHON=D:/ia/prumo-treino/venv/Scripts/python.exe
PRUMO_PAINEL_PORTA=4310
```
