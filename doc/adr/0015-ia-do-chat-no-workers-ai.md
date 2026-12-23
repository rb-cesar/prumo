# ADR 0015: a IA do chat é um modelo pronto do Workers AI

Data: 2026-12-23. Situação: aceito.

## Decisão

- O chat publicado entende a frase com `@cf/google/gemma-4-26b-a4b-it`, sem treino próprio e sem RAG.
- A IA tem dois canais padronizados: entra a frase (com o dia, os envelopes e a tela), sai o
  `ChatUnderstanding` de `packages/shared`. Ela não recebe a lista de tarefas, não lê nem grava o banco.
  Quem age é o Prumo: procura, mostra e só grava depois da confirmação.
- Se a IA falhar, demorar ou responder fora do formato, respondem as regras. O chat não tem mais o seletor
  Criar/Pesquisar/Editar/Excluir: sem a IA, o verbo no começo da frase diz o que fazer.
- `CHAT_ENGINE` no `wrangler.jsonc`: `workers-ai` ou `tunnel` (o `prumo-chat` no PC).

## Consequências

- A frase passa pelo Cloudflare.
- Cerca de 5 a 10 neurons por frase, dos 10 mil diários do plano grátis, divididos com a voz.
