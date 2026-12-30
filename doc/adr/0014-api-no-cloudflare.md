# 0014 — A API no Cloudflare

- **Data:** 2026-12-23
- **Status:** em teste, a pedido do dono do produto
- **O que muda nos outros ADRs:** 0011 (sai o Render e o `Dockerfile` da API; o resto vale) e 0013 (os fluxos passam a
  olhar o relógio a cada minuto, por alarme, sem depender de a API estar acordada)

## Decisão

- A API roda num **Worker**, e inteira dentro de **um Durable Object** (`src/worker.ts`): a fila do motor de fluxos precisa
  ser uma só, e o alarme dele substitui o `setTimeout` de 30 segundos.
- O banco continua no **Supabase**, acessado pelo **Hyperdrive**, com o usuário `prumo_api`. O RLS continua ligado sem
  nenhuma permissão: só esse usuário (que passa por cima dele) e o dono do banco leem.
- **No PC nada muda:** `src/main.ts` roda no Node, e os dois montam as peças pelo mesmo `src/compose.ts`.
- **Voz:** `POST /voice/transcriptions` recebe o áudio em base64 e devolve o texto, pelo Whisper do Workers AI. O chat do
  app grava (até 2 minutos) e põe o texto na caixa, sem enviar. No PC, o endereço responde `voice-unavailable`.
- **O chat usa as regras** enquanto o túnel até a IA do PC não estiver ligado (`apps/ai/README.md`): o `prumo-chat` não roda no Cloudflare.

## O que o Cloudflare obriga

- O relógio não anda enquanto o código roda: o script da pessoa é interrompido por contagem de passos, não por tempo.
- O servidor está sempre em UTC: a Trama Engine recebe o fuso e faz as contas de dia e hora nele.
- Não há threads nem arquivos: o QuickJS roda na própria execução.
- As migrações não rodam na subida. Elas são aplicadas de fora (`pnpm api:migrate` com o endereço do Supabase).

## Publicação

O Cloudflare lê o repositório do GitHub (Workers Builds). Comando de publicação:
`pnpm --filter @prumo/api exec wrangler deploy`.
