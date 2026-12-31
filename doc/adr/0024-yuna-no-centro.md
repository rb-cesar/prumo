# ADR 0024: a Yuna é o app e o centro

Data: 2026-12-30. Situação: aceito.

## Decisão

- O app novo é `apps/yuna-mobile`, em Expo com NativeWind. O `apps/mobile` sai no fim, quando o novo
  fizer o mesmo.
- A Yuna mora em `apps/api/src/agent`, no mesmo Worker, como um Durable Object próprio (`Yuna`), com o
  Agents SDK.
- Entre ela e os services há só o tool calling: `tools.ts` (o que ela sabe fazer) e `dispatch.ts`
  (confere e chama o service). Ela não passa por rota nem controller e não fala com o banco.
- Criar e mudar acontecem na hora, com Desfazer. Apagar pede ok antes.
- O modelo é o `@cf/google/gemma-4-26b-a4b-it`, do Workers AI, sem o modo de raciocínio.
- A conversa usa a mesma chave de acesso das rotas, no cabeçalho `Authorization`.
- As marcas de raciocínio que o modelo às vezes deixa escapar saem da resposta antes de chegar à
  tela, e das respostas guardadas.
- A fala é gravada no celular e transcrita por `/voice/transcriptions`. O texto vai para a caixa; só é
  enviado quando a pessoa manda.
- O menu tem a conversa e as tarefas; os milestones abrem por um cartão na tela de tarefas.
- A transição entre telas mora só em `app/shared/transitions.ts`, e os tempos e a curva em
  `app/styles/motion.ts`. As telas não sabem delas. A pilha é a em JavaScript (`expo-router/js-stack`),
  porque a do Android não deixa escolher a aceleração e o freio.
- A conversa é dividida por dia, sem a pessoa escolher: o dia vira quando a data mudou (no fuso
  dela) e houve 30 minutos sem conversa. O chat guarda e relê só o dia atual; os anteriores ficam no
  Durable Object, numa tabela própria, são pedidos só quando abertos e servem apenas para ler.
- Com o teclado aberto a janela não encolhe (`react-native-keyboard-controller`): só a caixa de texto
  sobe com ele; as telas e folhas com campos rolam até o campo em uso. A mensagem enviada aparece na
  hora e, se preciso, espera a vez numa fila no app.
- A Yuna não chama o TramaFlow. O que ela grava entra no log de eventos como `chat`.

## Consequências

- Os fluxos reagem ao que a Yuna fez na passada seguinte do relógio, em até um minuto.
- A Yuna só existe no Cloudflare: a API do PC (`main.ts`) não a serve.
