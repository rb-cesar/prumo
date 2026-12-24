# Log de eventos

Tudo o que acontece dentro do Prumo, num formato só. Quem registra não sabe quem lê.

- `model/`: a casca (`id`, `type`, `subject`, `actor`, `at`, `data`), igual para todo evento.
- `events/`: um especialista por tipo. Diz o formato do `data` e a frase que conta o evento.
- `factory/`: acha o especialista pelo `type`.
- `ports/`: "guardar e ler", sem saber onde. Na API, é a tabela `events`.

Evento novo: um arquivo em `events/` e uma linha em `factory/registry.ts`.

O que vem de fora (Agenda, GitHub) não entra aqui.
