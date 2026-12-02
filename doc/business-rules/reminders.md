# Lembretes de vencimento (fatia 7)

**Status: RASCUNHO, aguardando decisão do dono do produto.** Escrito em 2026-11-26. **O artefato publicado não tem tela nem texto de lembretes**, então, ao contrário das fatias anteriores, nada aqui vem dele: o que está decidido vem do ADR 0001 e o resto é proposta. Cada ponto em aberto está em "A decidir", no fim, com a **sugestão** do assistente: nada ali deve ser implementado antes de ser decidido.

## Objetivo

A pessoa é avisada no celular, **com o app fechado**, do que vence no dia, sem precisar lembrar de abrir o Prumo (ADR 0001).

## Conceitos

- **Lembrete:** uma notificação local do celular. Não usa internet nem servidor (ADR 0001).
- **Pendência que pede lembrete:** pendência **não concluída**, **com prazo** de hoje em diante, no ciclo ou no backlog, com ou sem valor.
- **Resumo do dia:** um único lembrete que junta as pendências com o mesmo prazo.

## Regras (propostas)

### BR-L01 Quando avisa
- Um lembrete **no dia do prazo, às 9h** (hora do aparelho).
- Pendência atrasada **não** gera novos avisos: ela já aparece em "Para hoje".
- Se o horário do dia já passou quando a pendência é criada ou alterada, não há aviso para aquele dia.

### BR-L02 O que o aviso diz
- **Uma pendência no dia:** título "Vence hoje"; texto com o nome dela.
- **Várias:** título "N pendências vencem hoje"; texto com os nomes, em ordem de prioridade (BR-T05), cortando com "e mais N".
- **Sem valores em dinheiro** no aviso: ele aparece na tela bloqueada.

### BR-L03 Tocar no aviso
- Abre o app na tela **Hoje**.

### BR-L04 Sempre em dia com as pendências
- Criar, concluir, reabrir, excluir ou mudar o prazo de uma pendência **atualiza os lembretes** na hora: pendência concluída ou excluída não avisa.
- Ao abrir o app, os lembretes são refeitos a partir do que está gravado.
- São agendados os avisos dos **próximos 30 dias** com vencimento; os mais distantes entram conforme os dias passam e o app é aberto. Quem passar mais de 30 dias sem abrir o app deixa de receber.

### BR-L05 Ligar e desligar
- Os lembretes nascem **desligados**. Um botão de sino no alto da tela **Hoje** abre a folha **Lembretes**, com o interruptor.
- A permissão de notificação do Android é pedida **só quando a pessoa liga**.
- Se a permissão for negada, o interruptor continua desligado e a folha explica que é preciso permitir as notificações do Prumo nos ajustes do Android.
- Se a permissão for retirada depois nos ajustes, a folha mostra o mesmo aviso.
- Desligar cancela todos os avisos já agendados.

### BR-L06 No navegador
- Na versão de navegador (usada para desenvolvimento) não há lembretes: a folha diz que eles funcionam só no celular.

## O que o Android pode fazer

- Para poupar bateria, o Android pode **atrasar** o aviso alguns minutos. Horário exato pede uma permissão extra, que a pessoa concede numa tela de ajustes.
- Alguns fabricantes (o seu celular parece ser Xiaomi) encerram apps em segundo plano e podem **segurar** os avisos até a pessoa liberar o "início automático" ou tirar a restrição de bateria. Isso só se confirma testando no aparelho.

## Casos de borda

| Caso | Resultado esperado |
| --- | --- |
| Três pendências vencem no mesmo dia | Um aviso só: "3 pendências vencem hoje" |
| Concluir a única pendência de um dia | O aviso daquele dia é cancelado |
| Mudar o prazo | Sai do aviso do dia antigo e entra no do novo |
| Pendência sem prazo | Nunca avisa |
| Criar às 10h uma pendência para hoje | Não há aviso hoje |
| Lembretes desligados | Nada é agendado |
| Reiniciar o celular | Os avisos continuam agendados (a conferir no aparelho) |

## Fora desta fatia

- Lembretes de aporte em metas e de revisão do ciclo.
- Aviso para pendência atrasada.
- Escolher horário diferente por pendência.
- Marcar como concluída direto pela notificação.

## A decidir (perguntas para o dono, com a sugestão)

1. **Quando avisar:** só no dia do prazo, ou também na véspera? *Sugestão: só no dia.* Menos avisos, e a tela Hoje já mostra os próximos 7 dias.
2. **Horário:** fixo às 9h, ou a pessoa escolhe um horário (um só, para todos) na folha Lembretes? *Sugestão: a pessoa escolhe, começando em 9h.* Custa pouco e evita que o aviso chegue em hora ruim.
3. **Um aviso por dia ou um por pendência:** *Sugestão: um resumo por dia*, para não virar uma pilha de notificações.
4. **Valores no aviso:** *Sugestão: não mostrar*, porque a notificação aparece com a tela bloqueada.
5. **Nome das pendências no aviso:** mostrar os nomes, ou só a quantidade? *Sugestão: mostrar os nomes*; um aviso sem nome ajuda pouco.
6. **Onde ligar:** o app não tem tela de ajustes. *Sugestão: um sino no alto da tela Hoje*, que abre a folha Lembretes.
7. **Nascem desligados:** *Sugestão: sim*, para a permissão do Android só ser pedida quando a pessoa quer.
8. **Horário exato:** pedir a permissão extra, ou aceitar alguns minutos de atraso? *Sugestão: aceitar o atraso.* Um aviso de vencimento do dia não precisa de precisão de minuto, e é uma permissão a menos. O ADR 0001 pede aviso "no horário"; se a sua intenção era precisão de minuto, escolha a permissão extra.
9. **Lembrete de aporte em metas** (citado como fatia 7 nas regras de metas): entra agora ou fica para depois? *Sugestão: depois.* A issue #21 pede só o aviso de vencimento.
