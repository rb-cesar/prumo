# 0015 — TramaFlow e o conector da Agenda do Google

- **Data:** 2026-12-23
- **Status:** o nome é decisão do dono do produto; o desenho do conector foi proposto a ele
- **Referências:** ADRs 0013 e 0014

## Decisão

- A função de automação se chama **TramaFlow**; no menu de baixo, **Flow**. Cada automação continua sendo um
  fluxo, e o motor, **Trama Engine**. O código e as tabelas não mudam de nome.
- A Agenda tem cinco blocos, só nas pontas: evento criado, evento mudou ou foi cancelado, evento vai começar,
  criar evento e mudar o evento. **Apagar eventos fica fora.**
- A API **pergunta à agenda a cada minuto** (`syncToken`), no mesmo alarme dos fluxos. Não há webhook.
- O login é OAuth, com o escopo `calendar.events` e só a agenda principal. O acesso duradouro fica no banco.
- Tarefa e evento ficam **ligados** em `calendar_links`, para remarcar um alcançar o outro. O que o Prumo
  escreve na agenda não volta como novidade.

## Limites desta entrega

- A reação leva até 1 minuto.
- Evento que se repete conta como um só nas mudanças; "vai começar" vale para cada ocorrência.
- Mudar o prazo da tarefa no app não dispara nada: ainda não há entrada "tarefa remarcada".
