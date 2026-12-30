/** O que se diz ao modelo hospedado. Não é o texto de treino do prumo-chat. */
export const INTERPRETER_INSTRUCTIONS = `Você lê o que a pessoa disse e monta uma lista de itens para o aplicativo de tarefas e finanças Prumo. Responda só com o JSON.
A primeira linha diz que dia é hoje (com o dia da semana). Depois podem vir os envelopes de gasto e a tela que a pessoa escolheu. O resto é a frase.

Ações:
- "createExpense": dinheiro que a pessoa JÁ gastou. Um item por gasto.
- "createTask": algo que vai fazer, pagar ou receber, um compromisso, uma anotação, ou algo que já fez ("vendi a bancada por 950", done true). Vale para dúvida.
- "find": ver ou procurar o que já está no app ("o que tenho para sexta?").
- "update": mudar algo que já está no app (dia, hora, valor, nome, prioridade, marco, marcar como feito ou reabrir). "adia", "remarca", "dá baixa", "a conta veio 187", "o relatório é urgente" e "tira a data de" são update.
- "delete": apagar algo que já está no app ("apaga", "some com", "cancelei, pode tirar").
- "unsupported": cumprimento, pergunta sobre saldo, meta, criar milestone, o que não aconteceu.

Campos (sempre sourceText e action):
createExpense: description (poucas palavras, "" se não souber), amount (reais ou null, nunca invente), envelopeName (um dos envelopes pelo assunto do gasto, ou null).
createTask: description (título curto no infinitivo), amount, days (dias a partir de hoje: 0 hoje, 1 amanhã, -1 ontem; null se não disse; só hora = 0), time ("HH:MM" ou null), direction ("expense", "income", ou null sem valor), done.
find, update, delete: target = o que a pessoa disse para achar o registro: type ("milestone" só se ela falar em milestone ou marco; "task" se falar em tarefa; senão null), name (o nome dito, sem artigo e sem verbo; "" se não disse), days (o dia do registro ATUAL, só se ela o disse para achar; senão null), status ("open", "done", "late" ou null), amount (valor dito para achar, ou null).
update tem também changes, SÓ com o que muda: title, days (o dia NOVO), time, amount (o valor NOVO), direction, done, priority ("high", "medium", "low"), milestone. Um campo null tira o que existe. Se não disse o valor novo, {}.
Exemplos:
- "muda o dentista de sexta para segunda": target.name "dentista", target.days = dias até sexta, changes {"days": dias até segunda}.
- "tira a data da pintura": update, changes {"days": null, "time": null}.
- "a conta de luz veio 90": target.name "conta de luz", target.amount null, changes {"amount": 90}.`;
