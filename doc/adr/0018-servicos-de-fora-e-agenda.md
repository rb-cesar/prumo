# 0018 — Serviços de fora na Trama Engine e a Google Agenda

- **Data:** 2026-12-23
- **Status:** aceito (etapa 4 do plano; o desenho das telas foi aprovado pelo dono)
- **Referências:** ADRs 0015, 0016 e 0017

## Decisão

- Serviço de fora não passa pelo log de eventos. Ele entra por `external/`, com quatro peças: Conexão, Escuta,
  Tradução (factory, um arquivo por tipo) e Ação. A caixa de entrada descarta repetidos.
- Há um sinal só para qualquer serviço (`kind: "external"`). Um serviço novo é uma pasta em
  `plugins/external/`, um adaptador na API e uma porta para as ações dele. O motor não muda.
- A API só pergunta a um serviço quando há fluxo ligado e completo que o usa.
- Agenda: Trigger (evento criado, mudou, para começar) e Action (criar, mudar). Apagar fica fora.
- A pessoa escolhe a agenda. O acesso pede os escopos `calendar.events` e `calendar.calendarlist.readonly`.
  Isso substitui o "só a agenda principal" do ADR 0015.
- O campo `evento` de um fluxo leva o evento e a agenda dele, para o Node poder repassar só um campo.
- Até onde cada agenda foi lida fica junto, em `google_connection.sync_token`. O banco não muda.

## Limites

- A reação leva até 1 minuto. A primeira olhada depois de ligar o fluxo só marca o ponto de partida.
- Criar e mudar evento não pedem ok por padrão; a pessoa pode ligar.
