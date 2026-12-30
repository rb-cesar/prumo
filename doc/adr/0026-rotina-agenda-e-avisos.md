# 0026 — Rotina diária, tarefa na agenda e avisos no chat

## Contexto

Os fluxos olhavam o relógio e os serviços de fora de minuto em minuto, e o lembrete existia em dois
lugares: na tarefa e na Google Agenda.

## Decisão

- **Rotina à parte das automações** (`services/routine.service.ts`): uma fila de partes (agenda, automações,
  e-mails, prazos), uma ou duas vezes por dia (padrão 7h e 18h, ajustável no Perfil, com "Rodar agora"). O
  alarme do Durable Object acorda só nesses horários. Cada parte tem a sua marca de até onde olhou: a que
  falha volta na rodada seguinte, sem repetir dentro da mesma e sem segurar as outras.
- **O que acontece aqui dentro continua na hora**: tarefa criada ou concluída ainda dispara fluxo.
- **E-mails novos** não precisam de fluxo: sem promoções e redes sociais, com no máximo uma chamada de IA
  por rodada.
- **Lembrete é evento na Google Agenda.** A tarefa tem prazo e, se a pessoa pedir, um evento que muda e sai
  junto com ela; concluir mantém o evento. O que se muda na agenda volta pela rotina. Contra o eco: o que o
  app escreveu é reconhecido pela versão do evento, e o que veio da agenda (`calendar`) não volta para ela.
- **Avisos no chat sem IA**: a API junta por assunto e põe uma mensagem pronta na conversa, com a caixa de
  tarefas que já existe. A hora de uma tarefa é calculada no app aberto.

## Consequências

- Um fluxo de horário, de e-mail, de agenda, de planilha ou do GitHub roda na próxima rotina, não na hora.
  Um passo "Esperar" também. O Trigger de evento "para começar" só enxerga o que começa até uma hora depois
  de uma rodada.
- O app fechado não avisa da hora de uma tarefa: quem avisa o celular é a Google Agenda.
