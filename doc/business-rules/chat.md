# Chat com IA (ainda sem fatia)

**Status: decisões aceitas pelo dono do produto em 2026-11-26. Há pontos em aberto, no fim. A primeira etapa (só gastos, com motor provisório de regras) está no código, ainda sem teste no celular.** O desenho aprovado está no canvas "Prumo · Chat com IA" (cópia em `doc/design/chat-canvas/`), não no artefato "Prumo". A parte técnica está no ADR 0004 (proposta).

## Requisito de desenvolvimento (dono do produto, 2026-11-26)

A estrutura de **actions e eventos** faz parte do desenvolvimento do chat, e vale para o app todo, não só para a IA. Refatora-se o que for afetado; o restante pode ser melhorado depois. Detalhes no ADR 0004.

## Objetivo

A pessoa pede em linguagem comum, **sem sair do Prumo**, o que quer registrar. O app monta um plano, ela confere, e só então ele grava.

## Conceitos

- **Chat:** aberto por um botão na barra de baixo; ocupa a tela inteira, por cima das telas do app (BR-C12).
- **Plano:** a resposta a um pedido, com **um cartão por ação**.
- **Alerta:** um aviso no cartão, gerado pelo **código do app** (não pela IA), a partir do plano, das regras e do que está gravado.

## Regras

### BR-C01 O que o chat faz (primeira versão)
- Cria **gasto**, **entrada**, **pendência**, **meta** e **aporte**, pelas mesmas regras das telas (finanças, pendências e metas).
- Conclui uma pendência aberta quando a pessoa confirma que é dela que falou (BR-C06).
- **Não exclui nem edita** o que já existe, além dessa conclusão.
- Não responde perguntas sobre a situação financeira. A pessoa vê isso nas telas.

### BR-C02 Nada é gravado sem confirmação
- O app mostra a frase da pessoa no alto e os cartões abaixo.
- Cada cartão pode ser marcado, desmarcado ou ajustado. **Marcar não grava nada.**
- Um **botão único** no final grava **só os marcados, todos juntos ou nenhum**.
- O que ficar desmarcado é descartado.
- Dois toques no botão não gravam duas vezes.
- O cartão mostra o que o app entendeu, por exemplo "sexta → sex, 27 nov".
- Se faltar uma informação obrigatória, ela é pedida: nunca inventada.

### BR-C03 Alertas
- **Precisa resolver:** o cartão não pode ser marcado até ser corrigido. Exemplos: falta valor, envelope ou prazo da meta; aporte em meta que não existe; a dúvida "é essa pendência?".
- **Só atenção:** a pessoa pode marcar mesmo assim. Exemplos: será gravado com a data de hoje; o envelope vai estourar; o saldo vai ficar negativo; já há um gasto igual hoje.
- Um alerta aparece só quando há motivo.
- Os alertas olham o **conjunto marcado** e são recalculados a cada mudança (dois gastos que cabem separados podem estourar o envelope juntos).
- Se um valor dito na frase não aparece em nenhum cartão, o app avisa.

### BR-C04 Como o cartão nasce
- **Sem alerta:** vem **marcado**.
- **Com qualquer alerta:** vem **desmarcado**.
- Se surgir um alerta num cartão já marcado, ele é **desmarcado, com destaque**.
- Um cartão que depende de outro segue o encadeamento da BR-C09.

### BR-C09 Cartões encadeados
- Um cartão **depende** de outro quando só pode ser gravado se o outro for. Exemplo: o aporte na meta que o mesmo plano cria.
- O encadeamento é **visual**: o dependente fica **logo abaixo** do cartão de que depende, **recuado** e **ligado a ele por uma linha**, com o texto "depende de: <nome do cartão>". Isso vale mesmo que a pessoa tenha dito as duas coisas em outra ordem.
- Um cartão pode ter vários dependentes, um abaixo do outro, na mesma linha.
- Com o cartão principal **desmarcado**, os dependentes ficam **apagados, desmarcados e bloqueados**, com a ligação interrompida e a explicação ("marque a meta para incluir o aporte").
- Ao **marcar de novo** o principal, cada dependente volta a ficar como estava antes, se continuar sem nada a resolver e sem alerta novo.
- Desmarcar um dependente **não** desmarca o principal.

### BR-C05 Datas, ciclo e prioridade
- A pendência com prazo **até o sábado do ciclo atual** vai para o ciclo; com prazo depois, ou sem prazo, para o **backlog**. O cartão mostra e a pessoa pode trocar (cumpre a escolha da BR-T01).
- "sexta" (ou outro dia da semana): o próximo; se hoje for esse dia, hoje.
- "dia 10": o próximo dia 10.
- "até março": o último dia de março.
- "semana que vem": o chat **pergunta o dia**.
- Gasto, entrada e aporte são **sempre de hoje** (BR-F03). Se a pessoa falou em outro dia ("ontem"), o cartão avisa.
- A prioridade é **média**; é **alta** só se a pessoa disser "urgente" ou "importante".

### BR-C06 Pendência parecida
- Quando a pessoa conta algo que pagou ou recebeu e há **pendência aberta parecida**, o app pergunta se é ela: **concluir e lançar**, ou criar um lançamento separado. Quem procura é o código, não a IA.
- Se o valor dito for diferente do valor da pendência, o app aponta a diferença e pergunta antes de lançar.
- Enquanto a pergunta não for respondida, o cartão não pode ser marcado.

### BR-C07 Metas
- Aporte só em **meta que existe**. Se não existir, o chat pergunta; **nunca cria a meta sozinho**.

### BR-C08 O que a IA recebe
- A frase **inteira, com os valores que a pessoa disser**, a **data de hoje** e os **nomes atuais** dos envelopes e das metas. Numa correção por conversa (BR-C10), recebe também o rascunho que está na tela, sem dados gravados.
- **Não recebe o que está gravado** no app: saldo, lançamentos, pendências nem os valores deles, nem os que aparecem nos alertas.
- Os nomes vão a cada pedido; o modelo não os decora.
- Se a IA for de **outra empresa**, antes do primeiro envio a pessoa vê um aviso do que sai e confirma o acesso. A IA do próprio Prumo, mesmo fora do celular, não precisa do aviso.

### BR-C10 Entrada e conversa
- O chat tem uma **caixa de texto comum**, como a de qualquer chat. A pessoa **pode digitar** normalmente; **ditar é uma opção, não uma exigência**. Tudo o que o chat faz funciona dos dois jeitos.
- Na primeira versão, o ditado usa o **microfone do teclado** do celular. Um botão de microfone do próprio Prumo fica para depois, se fizer falta.
- O texto ditado **não é enviado sozinho**: a pessoa confere e corrige antes.
- A pessoa fala **do próprio jeito**, sobre uma ou várias coisas de uma vez, sem comandos fixos.
- Ela pode **corrigir conversando** ("na verdade foi 18", "põe em Lazer", "tira a segunda"). A correção muda o plano da tela; nada é gravado.
- Quando o pedido é algo que o app não faz (por exemplo, repetir uma pendência toda semana), o chat **diz que ainda não sabe fazer**. Nunca força o pedido num cartão parecido sem avisar.

### BR-C11 Sugestões e seletores
- Em caso de dúvida com um **palpite razoável**, o campo já vem **preenchido, marcado como sugestão e com destaque**, e a pessoa troca com um toque.
- **Sem palpite**, o campo vem vazio e o cartão fica em "precisa resolver". Nunca se inventa.
- Têm seletor, quando houver dúvida: envelope, tipo da ação (os campos do cartão mudam junto), ciclo ou backlog, a pagar ou a receber, meta, qual pendência foi paga (as candidatas e "nenhuma") e data (com calendário).
- **Sugestão não é alerta:** sem outro problema, o cartão vem marcado (BR-C04).
- Trocar uma opção refaz as validações e os alertas.
- O que a pessoa já escolheu antes para a mesma coisa (por exemplo, "sorvete" em Lazer) pode virar a sugestão. Quem faz isso é o código, sem mandar o histórico à IA.

### BR-C12 Como se chega ao chat e como se sai
*Design aprovado pelo dono do produto em 2026-11-26.*
- A barra de baixo tem **Hoje, Pendências, Finanças, Chat e Mais**. O **Chat** abre com **um toque só**: o dono quer que ele seja fácil de acessar.
- Ao tocar no **Mais**, **o próprio botão estica para cima**, com animação, e mostra **Histórico** e **Metas**. Ele fica destacado quando a pessoa está em uma dessas duas telas.
- O botão **+** continua solto nas telas: adicionar leva **um toque só**.
- Tocar fora, ou no "Mais" de novo, fecha.
- O chat ocupa a **tela inteira**, sem a barra de baixo.
- No alto há uma **barra de cabeçalho**, com fundo próprio, e uma **seta de voltar à esquerda** do título. Ela volta para a tela de onde a pessoa veio; o gesto de voltar do Android faz o mesmo.

### BR-C13 Conversas guardadas
*Decidido pelo dono do produto em 2026-12-19.*
- O chat guarda as **conversas**, e uma **lista lateral** mostra as antigas, para abrir de novo.
- Ao abrir o Chat, a pessoa **continua a última conversa**. Um botão começa outra.
- O **título** é a primeira frase da conversa, e a pessoa pode renomear.
- Confirmar ou cancelar um plano **não apaga** a conversa da tela.
- Apagar uma conversa **não apaga** os gastos nem as tarefas criados nela.

## Em aberto

1. **Motor de IA:** em experimento (`doc/experiments/ia-local/`). Um modelo de 0,8 bilhão no aparelho, sem treino, não bastou no PC. Continuam como opções: treinar o pequeno, ou uma API externa.
2. **Texto da confirmação de acesso** para motor externo, e se ela volta a aparecer quando os nomes mudam.
3. **Valor diferente da pendência (BR-C06):** vale o valor dito ou o da pendência? O da pendência é atualizado? Hoje o app lança sempre o valor da pendência. *Sugestão, ainda não decidida: lançar o valor dito, mostrar os dois antes de confirmar e atualizar a pendência para o valor pago.*
4. **Título e descrição:** são obrigatórios. Falta definir como o chat os escreve.
5. **Datas:** "dia 10" quando hoje é dia 10; "dia 31" em mês sem dia 31; "até março" quando março é o mês atual.
6. **Quando entra:** a sugestão do assistente é depois dos Lembretes (fatia 7) e do Backup (fatia 8).
7. **Horário na pendência:** a pessoa fala coisas como "hoje às 6 vou correr meia hora". O app guarda só o dia, sem hora nem duração, e o aviso do rascunho dos Lembretes não sai na hora de cada pendência. *Em avaliação: horário opcional, com aviso naquela hora; a duração ficaria no título.* Decidir antes da fatia 7.
8. **Valor que depende do que está gravado** ("guarda o que falta"): *sugestão: campo vazio, em "precisa resolver", com um atalho quando o código souber calcular.*
9. **Achar a pendência quando as palavras são diferentes** ("energia" e "conta de luz"): *sugestão: lista de palavras equivalentes no código e um botão "é de uma pendência?" no cartão.* Mandar à IA os títulos das pendências mudaria a BR-C08.
10. **Voz e privacidade:** conferir no aparelho se o ditado do teclado funciona sem internet ou se envia o áudio a um serviço.

## Ideias para depois (não decididas, não implementar)

### Comportamento padrão: o chat aprende os hábitos
*Contada pelo dono do produto em 2026-11-26, que a considera importante.*

**A ideia:** o chat aprende o que a pessoa costuma pedir e como costuma se organizar no sistema, e passa a **sugerir com base no que sabe sobre ela**.

**O raciocínio do dono:** de um mês para o outro, os comportamentos costumam seguir um padrão, e os gastos são mais ou menos os mesmos, com poucas variações. O que mais varia são **lazer, imprevistos, compras e investimentos**. Os investimentos são **uma camada à parte**, porque têm um lado **constante** e um lado **variável**.

**Observações do assistente (para quando a ideia for retomada):**
- Boa parte pode ser feita por **código, contando o histórico no próprio aparelho** (o que se repete, em que dia, com que valor e em qual envelope), sem treinar a IA com os dados da pessoa e sem mandar o histórico a ela (BR-C08).
- A sugestão entraria como **cartão ou campo sugerido**, com destaque, e nunca seria gravada sem confirmação (BR-C02). A BR-C11 já tem um começo disso: o que foi escolhido antes vira sugestão.
- É preciso **alguns meses de dados** para haver padrão.
- O app **não tem hoje o conceito de investimento**: só aporte em meta. E não tem nada que se repita (gasto ou pendência recorrente). Os dois precisariam de regras próprias.
- A decidir quando retomar: como a pessoa vê, corrige e apaga o que o app aprendeu.

#### Memória das preferências (parte da mesma ideia)

**Do dono do produto:**
- Haver um **arquivo de memória** que tanto o **código** quanto a **própria IA** possam aproveitar. Primeiro pensou em Markdown; depois, em **JSON**.
- Alterar a memória pode ser uma **action nova**, **sem cartão**: um comportamento de **segundo plano**.
- Segundo plano **não quer dizer secreto**: a pessoa tem ciência do que acontece.
- No futuro, o app terá uma **tela de configurações** que diz se a IA ou o app **deve ou não guardar memória das preferências**.
- A pessoa tem **acesso à memória**, mostrada de **forma visual** (mesmo sendo JSON), com **liberdade de apagar ou adicionar**.

**Sugestões do assistente, ainda não decididas:**
- Guardar no **banco do app**; o JSON é o formato em que o código entrega ou exporta. Não é um arquivo solto.
- Lembrar só o que **não dá para calcular** do histórico (preferências e correções).
- A action de segundo plano **só mexe na memória**, nunca em gastos, pendências ou metas, e só aprende com o que foi confirmado. É uma exceção à BR-C02. A IA não grava o que ela mesma deduzir: só o que a pessoa pedir. As correções são vistas pelo código.
- Mostrar um **aviso discreto** quando algo for aprendido ("Anotado: sorvete → Lazer · Desfazer").
- O que a pessoa **adicionou à mão** vale mais que o que o app aprendeu. O que ela **apagou** não é aprendido de novo sem ela pedir.
- Entregar memória à IA **muda a BR-C08**; começar com o código aplicando as sugestões.
- **A decidir:** ao desligar a memória, o que já foi guardado fica parado ou é apagado? (Sugestão: fica guardado, sem ser usado, com um botão separado "apagar tudo".)
