# 0020 — Plugin do GitHub

- **Data:** 2026-12-23
- **Status:** aceito (etapa 5 do plano; o desenho das telas foi aprovado pelo dono)
- **Referências:** ADRs 0015 e 0018

## Decisão

- O GitHub entra pelo mesmo `external/` da Agenda. O motor não muda.
- **Conexão por chave de acesso** (*fine-grained personal access token*), que a pessoa cria no GitHub e cola no app.
  Não há app OAuth nem segredo no Cloudflare. Permissões: `Issues` (ler e escrever) e `Pull requests` (ler), só
  nos repositórios escolhidos. A chave fica no banco, como o acesso do Google.
- **Trigger:** issue aberta, issue fechada, pull request aberto, pull request juntado. Sai título, número, autor e
  link.
- **Action:** criar issue, comentar e fechar issue. As duas últimas usam o número que chega pelo fluxo. Nascem
  pedindo o ok.
- A API pergunta a cada 1 minuto, só pelos repositórios que algum fluxo ligado escuta. A primeira olhada só marca
  o ponto de partida.
- O que um fluxo escreve fica em `github_writes`: o mesmo passo não escreve duas vezes, e a issue que o Prumo
  criou ou fechou não volta como novidade.

## Limites

- A reação leva até 1 minuto. Aviso na hora (webhook) fica para depois.
- A lista de repositórios pode mostrar os públicos da conta: a chave os lê, mas não escreve neles.
- A chave tem a validade que a pessoa escolher ao criar. Vencida ou apagada, o app pede outra.
