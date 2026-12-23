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
