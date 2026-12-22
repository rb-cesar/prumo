# O llama-server com o modelo do Prumo. O arquivo prumo.gguf é copiado para esta pasta antes (não vai para o Git).
FROM ghcr.io/ggml-org/llama.cpp:server
COPY prumo.gguf /model/prumo.gguf
ENTRYPOINT ["/bin/sh", "-c"]
# Sem a chave, não sobe: o serviço ficaria aberto para qualquer um.
CMD ["exec /app/llama-server --model /model/prumo.gguf --host 0.0.0.0 --port ${PORT:-8080} --ctx-size 4096 --api-key \"${AI_API_KEY:?defina AI_API_KEY}\""]
