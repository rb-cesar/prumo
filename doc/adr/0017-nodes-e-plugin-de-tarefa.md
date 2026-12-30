# 0017 — Nodes e plugin de Tarefa

Data: 2026-12-23

## Decisão

- Um fluxo tem três peças: **Trigger** (começa), **Node** (trata os dados) e **Action** (faz).
- Trigger e Action vêm de um **plugin**. O Node é um só: nome, campos que entram, código e campos que saem.
  Devolver `null` para o caminho, sem erro.
- Saem os blocos Decisão, Esperar, Tratar dados e Mudar prazo. Os da Agenda saem até a etapa dela.
- Plugin de Tarefa: o Trigger escolhe uma tarefa e o que acontece com ela (concluída, reaberta, mudou o
  prazo, mudou o valor, prazo chegando); a Action conclui, muda o prazo ou muda o valor.
- O Trigger de Tarefa lê o log de eventos (ADR 0016). "Prazo chegando" não é um evento: a API conta ao motor
  o prazo das tarefas abertas, e o Trigger dispara às 8h, no dia ou 1, 3 ou 7 dias antes.
- Mudar dinheiro sempre pede ok. O que um fluxo faz não dispara outro fluxo.
- Os fluxos antigos saem da tela e ficam guardados no banco (migração 0013).
