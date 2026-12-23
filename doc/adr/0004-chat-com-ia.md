# 0004 — Chat com IA: actions, eventos e motor trocável

- **Data:** 2026-11-26
- **Status:** proposta. **Continua valendo** a ideia central: a IA interpreta, o código decide o que é válido e só grava
  o que a pessoa confirmar, com o motor atrás do contrato `PlanDrafter`. **Não valem mais** o modelo no celular (ADR
  0011: é um serviço, com as regras de reserva), as actions como peça própria (ADR 0007) nem os caminhos citados. Os
  eventos entre módulos não foram criados.
- **Referências:** `doc/business-rules/chat.md`; ADR 0001; ADR 0003; `doc/standards/PADRAO-NUCLEO.md` §5 (tabela dos níveis); `doc/standards/PADRAO-FRONTEND.md` §6.7 e §11.3

## Contexto

O dono do produto quer registrar pendências, lançamentos e metas conversando, dentro do app, com um plano
que ele aprova antes de qualquer gravação. A IA erra, e o motor ainda não está escolhido (modelo no
aparelho ou API externa).

## Requisito decidido pelo dono do produto (2026-11-26)

- A estrutura de **actions e eventos faz parte do desenvolvimento da IA**; não é uma tarefa à parte.
- Ela **não serve só à IA**: as telas usam as mesmas actions, e uma parte do app reage ao que outra fez
  sem importar o código dela.
- Refatorar o que for **afetado** é aceito, mesmo em outras partes do app. O que não for afetado pode
  ficar para depois.
- O app também é um projeto de **aprendizado**.

## Divergência do padrão

O Prumo é um app de nível 1, e a tabela dos níveis do núcleo diz que, nesse nível, **não há eventos entre
módulos**. Este ADR diverge disso de propósito, pelo requisito acima. Para conter o custo: um emissor
**pequeno, tipado e dentro do próprio app**, com poucas ligações num só lugar. Não é uma arquitetura
orientada a eventos, e só nasce um evento quando alguma parte precisa reagir a ele.

## Actions e eventos (desenho proposto)

| | Action | Evento |
|---|---|---|
| É | um pedido: "faça isto" | um fato: "isto aconteceu" |
| Exemplo | `createTask` | `taskCreated` |
| Pode ser recusado | sim | não |
| Quem trata | **um** executor | quantas partes quiserem, ou nenhuma |

- **Dois moldes separados**, só com dados e somente leitura. Nenhum dos dois se executa ou se avisa.
  Sem "classe mãe" enquanto não houver algo comum de verdade.
- **Catálogo de actions:** para cada uma, nome, descrição, parâmetros (tipo, obrigatório, opções) e como
  se comporta (`card`, que espera confirmação, ou `background`). Dele saem o que a IA recebe, o formato
  travado da resposta, os campos do cartão e a conferência do preenchimento. As **regras de negócio não
  são copiadas** para ele: continuam nas classes de domínio.
- Há uma action **"não sei fazer"**, para o motor ter saída quando o pedido não é atendido.
- **Rascunho e action válida são coisas diferentes:** o rascunho aceita campos vazios e vira cartão; só a
  action que passou na conferência pode ser executada.
- **O que precisa acontecer junto não é evento.** Concluir a pendência e lançar o gasto é uma operação só,
  com chamada direta e gravação de tudo ou nada. Evento é para consequência que pode ser feita ou refeita
  depois (lembrete, memória). A falha de uma reação não derruba as outras, precisa ser percebida e pode
  ser refeita.
- As ligações entre eventos e reações ficam **num só lugar**, ao iniciar o app (como o `main.tsx` já faz
  com os serviços).

## Refatoração prevista (levantamento inicial, a confirmar no código)

- **Afetado:** o que hoje cria ou muda dados direto dos models das telas (criar pendência, lançar, criar
  meta, aportar, concluir pendência) passa a ser executado pelas actions, em lugar compartilhado, porque
  uma tela não importa de outra. A camada `data/` ganha a gravação de tudo ou nada.
- **Em princípio não afetado:** as partes que só leem e mostram dados.
- **Como:** primeiro refatorar **sem mudar o comportamento**, com os testes passando; só depois construir o
  chat em cima.

## Decisão proposta: o chat

**Híbrido: a IA interpreta; o código decide o que é válido e é o único que grava.**

Uma sequência de passos, chamados um depois do outro. Os eventos entram **depois** da gravação, para as consequências:

1. o motor transforma a frase num rascunho;
2. o código completa o que é cálculo (data, valor);
3. o código valida com as **mesmas classes de domínio** das telas;
4. o código gera os alertas: cada um é uma regra pura, que recebe o plano e os dados e devolve um aviso
   ou nada;
5. a pessoa confere os cartões; ajustar um deles repete os passos 3 e 4;
6. na confirmação, o código valida de novo e grava pelos adaptadores de `data/`.

**O motor fica atrás de um contrato**, em `infra/`, como o ADR 0001 prevê para os lembretes:

```ts
type PlanDrafter = {
  draftPlan(request: {
    phrase: string;
    today: string;
    envelopeNames: string[];
    goalNames: string[];
    /** Só numa correção por conversa (BR-C10): o rascunho da tela, sem nada que esteja gravado. */
    currentDraft?: unknown;
  }): Promise<unknown>; // não confiável: validado com Zod antes de virar plano
};
```

- O motor **não acessa o banco**.
- Entra por parâmetro, pelos serviços do app. Regras, alertas e telas não sabem qual é.
- Na primeira versão nascem só o contrato, o **falso** (para testes, inclusive com respostas ruins) e
  **um motor real**. Os outros só quando forem usados.

**Primeira etapa (só gastos):** o contrato leva apenas `phrase`, `today` e `envelopeNames`; `goalNames` e
`currentDraft` entram com o aporte e com a correção por conversa. O motor real é provisório e feito de
regras de texto (`infra/rules-plan-drafter.ts`). As conferências que não podem depender do motor (outro
dia na frase, valor que ficou de fora) são do código, em `pages/chat/domain/`. Gravar tudo ou nada já
existe para lançamentos (`createExpenses`, um comando SQL só); a transação que junta pendências e metas
continua pendente. Ainda não há eventos: nada precisou reagir.

## O que precisa ser construído

- **Gravar tudo ou nada:** hoje cada adaptador grava um item por vez. O plano precisa de uma transação
  que cubra pendências, lançamentos e metas.
- **Confirmação única:** o segundo toque não pode repetir a gravação.
- **Prova de frases:** um conjunto com o plano esperado, rodado quando mudam o modelo, as instruções ou o
  código. Parte das frases precisa vir de quem não escreveu o código nem o treino.

## Consequências

- Fica mais difícil ver **quem reage a quê**: a lista de eventos é tipada e as ligações ficam num só lugar.
- Há mais código a refatorar antes do chat aparecer na tela.
- O código de suporte é a rede de segurança: cada regra tem teste, e todo erro vira teste antes da
  correção.
- O contrato permite trocar de motor, mas **não garante a mesma qualidade**: cada motor passa pela mesma
  prova.
- Com **modelo no aparelho**, o ADR 0001 se mantém (funciona sem internet e os dados não saem). Com
  **motor externo**, o chat passa a exigir internet, e a frase, a data e os nomes saem do celular: o ADR
  0001 precisa ser revisto, com aviso e consentimento (BR-C08). Se for preciso guardar uma chave de
  acesso, ela não vai embutida no APK.
- O código ajuda a barrar o que é inválido ou arriscado, mas **não adivinha a intenção**: um plano válido
  pode estar errado. A conferência da pessoa continua necessária.
- **Quando rever:** na escolha do motor.
