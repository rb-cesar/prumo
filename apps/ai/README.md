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

A tela tem três abas, na ordem do trabalho:

| Aba | O que faz |
|---|---|
| Frases | traz do chat o que você mandou e o que confirmou; você corrige o gabarito e separa **treino** de **prova** |
| Variantes | multiplica as frases de treino: por código (troca valores, horas, dias, nomes) ou pelo `qwen2.5:7b` do Ollama, com conferência e amostra para revisar |
| Treinos | **Ensaio** (10 passos, não salva) ou **Treino completo** (frases geradas mais as suas, 2 épocas e as provas). Não troca o modelo em uso |

As suas frases são pessoais: ficam em `D:/ia/prumo-treino/frases`, fora do repositório. As de prova nunca entram no
treino, e o que for parecido demais com elas é descartado.

Cada run fica em `D:/ia/prumo-treino/runs/<data>-<tipo>`. Fechar o painel para o run. Juntar e converter o modelo
ainda é à mão (`doc/experiments/ia-local/gastos/treinado.md`).

Para trazer as frases, copie `.env.example` para `.env` e preencha `PRUMO_API_URL` e `PRUMO_API_CHAVE`
(a chave sai de `pnpm api:key create "Painel"`). A API precisa estar com a migração `0010`, que passa a guardar como você corrigiu
os cartões de **tarefa**; antes dela, só a correção dos gastos era guardada.
