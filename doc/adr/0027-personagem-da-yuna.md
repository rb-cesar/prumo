# 0027 — A personagem da Yuna dentro do app

## Contexto

A personagem animada (Iki) existia só como página. O app tinha um "Y" no lugar dela, e o aviso da hora de
uma tarefa só saía com o app aberto (ADR 0026).

## Decisão

- **Pacote `yuna-character`**: quem ela é, o que sabe fazer (`reactions.ts`), as marcas que a IA escreve, o
  `Orchestrator` (classe que recebe a situação inteira e manda uma reação por vez) e, em `./native`, a
  página e o componente. A API usa a parte pura; o app usa as duas.
- **A personagem roda num WebView**, na própria página dela, sem a tela de controles e com uma ponte
  (`bridge.js`). Personagem nova: `node scripts/build-character.mjs <pagina.html>`.
- **A IA marca a reação no texto** (`[[happy]]`). O servidor tira a marca e manda a lista na parte
  `data-emotions` da mensagem. Nenhuma chamada a mais.
- **Três tamanhos** no chat, guardados no celular: só o rosto (padrão, a página nem abre), em cima da
  conversa e na tela toda.
- **A hora de uma tarefa é avisada pelo servidor**: o mesmo alarme da rotina acorda também nela. É a
  exceção ao "uma ou duas vezes por dia" do ADR 0026.
- Sem voz por enquanto.

## Consequências

- A página pesa 11 MB dentro do app.
- Com o app fechado, o aviso fica na conversa, mas o celular não toca: não há push.
