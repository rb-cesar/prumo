# ADR 0028 — Notificações com o app fechado

## Decisão

- O que a Yuna avisa na conversa sem ser perguntada também vira notificação no Android, num app
  instalado (APK). No Expo Go não há notificações.
- O envio usa o Firebase Cloud Messaging direto da API, sem o serviço de push do Expo: uma conta a
  menos, e é grátis.
- Os endereços dos aparelhos ficam no Durable Object da Yuna, sem tabela nova no Postgres.
- A hora de uma tarefa que tem evento na Google Agenda não vira notificação: a agenda já avisa.
- A chave do Firebase é o segredo `FCM_SERVICE_ACCOUNT` do Worker. Sem ela, nada muda.
