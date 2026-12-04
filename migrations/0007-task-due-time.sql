-- O horário do dia de uma tarefa, em 24 horas (HH:MM). É opcional e só vale junto de um prazo; quem
-- confere isso é a regra da tarefa. As tarefas que já existem ficam sem horário.
ALTER TABLE tasks ADD COLUMN due_time TEXT;
