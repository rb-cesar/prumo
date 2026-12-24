# 0022 — Condição e listas

- **Data:** 2026-12-24
- **Status:** aceito
- **Referências:** ADRs 0017 e 0021

## Decisão

- **Condição** é um Node sem código, com duas saídas, "Sim" e "Não". A pessoa escolhe o dado, a comparação e o
  valor num formulário. Os dados passam como chegaram.
- O passo guarda a saída por onde seguiu; o outro caminho é descartado, como no `null` de um Node.
- Um campo vazio só é "vazio" e "diferente de". Textos se comparam sem olhar maiúsculas.
- Sem migração: `flow_steps.port` já aceitava `yes` e `no`.

## Limites

- Uma comparação por Condição. Para juntar duas, ligam-se duas em seguida.
- Um fluxo com Condição pede o app novo.
