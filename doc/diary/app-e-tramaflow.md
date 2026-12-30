# Diário: o app e o TramaFlow

O que foi feito no app fora do treino da IA, **na ordem em que aconteceu**, com o que deu certo, o que deu
errado e o que foi corrigido. O caminho do modelo do chat fica no [diário da IA](ia-no-chat.md).

**Como ler e continuar este diário**

- Cada entrada mostra **o que se sabia naquela hora**. O que mudar vira uma entrada nova, sem reescrever as
  antigas.
- As entradas até 23/12 foram escritas **em 23/12, depois dos fatos**, a partir dos commits, dos pull requests e
  das conversas com o assistente. A de 04 a 21/12 só tem os commits como fonte.
- "Publicado" quer dizer que a API está no ar. "No celular" quer dizer que o APK foi instalado.
- Os horários são de São Paulo.

---

## 04 a 21/12: camadas, monorepo e API

### O que fizemos

- 04 a 08/12: o app foi reorganizado em camadas (schema, repository, services, controller), com o front-end em
  `src/app` e um hook por componente (ADRs [0007](../adr/0007-arquitetura-em-camadas.md),
  [0008](../adr/0008-front-end-em-app.md) e [0009](../adr/0009-componentes-com-hook-proprio.md)).
- 19 a 21/12: o app passou para `apps/mobile`, em monorepo, e nasceu a API, com Postgres e chave de acesso
  ([ADR 0011](../adr/0011-back-end-e-monorepo.md)).

**Naquele momento:** esse trabalho estava em uma branch separada (PR 34), fora da `main`.

---

## 22/12: redesenho, tarefas como issues e fluxos

### O que fizemos

- O dono pediu mudar muito o comportamento do app e **ver o desenho antes do código**. O protótipo foi ajustado
  em várias rodadas, com o retorno dele.
- Decisões: metas e ciclo semanal saem; tarefa e lançamento viram a mesma coisa, com **valor opcional**; o
  servidor começa vazio, sem importar os dados antigos; opções gratuitas sempre que possível.
- Estudo de motores de automação de código aberto e criação da **Trama Engine**, um motor próprio
  ([ADR 0013](../adr/0013-trama-engine-e-fluxos.md)).
- Tarefas como issues, com milestones, e Finanças como visão das tarefas
  ([ADR 0012](../adr/0012-tarefas-como-issues.md)). Tudo entrou na `main` pelo PR 37.

### O que deu errado e foi corrigido

- **A base errada.** As primeiras versões da base (PR 35) e da automação (PR 36) partiram do app só local, e não
  do app com front-end e back-end separados (PR 34). **Correção:** as duas foram refeitas sobre o PR 34, em um PR
  só (37), e os antigos foram fechados sem merge.
- **A aba de fluxos era uma lista de passos.** O dono queria um diagrama montado por quem usa. **Correção:** a
  aba foi refeita como diagrama.
- **Exemplo confuso.** Um nome fictício de repositório no desenho pareceu algo fixo no app. **Correção:** o
  bloco passou a mostrar o espaço que a pessoa preenche.
- **Coautor nos commits.** Os commits que o PR 37 levou para a `main` tinham o assistente como autor ou coautor,
  contra o pedido do dono. **Correção:** com o ok dele, a `main` foi reescrita, com o mesmo código. A versão
  anterior ficou em `backup/main-com-coautor`.

**Naquele momento:** nada tinha sido testado no Android, e a API não estava publicada.

---

## 23/12, parte 1: Cloudflare, celular e chat

### O que fizemos

- O dono trocou o Render pelo **Cloudflare**, para aproveitar a transcrição de voz. A API passou a rodar em um
  Worker com um Durable Object, com o banco no Supabase ([ADR 0014](../adr/0014-api-no-cloudflare.md)).
- **Uma branch de trabalho só**, a `stage` (PR 45), a pedido dele. Cada envio para ela publica a API.
- O app novo foi instalado no celular por cima do antigo, depois de copiar o banco antigo para o PC.
- No chat: pesquisar, editar e excluir; a IA do Workers AI entendendo a frase; e gravar áudio. Os detalhes da IA
  estão no [diário da IA](ia-no-chat.md).
- A Trama Engine foi reorganizada em kernel, eventos, portas e plugins, sem mudar o comportamento.

### O que deu certo

- No ar e no plano grátis: acesso, um fluxo diário com script no horário certo, script sem fim interrompido e
  transcrição em português com áudio gerado por computador.
- O app instalado abriu e leu os dados da API publicada.

### O que deu errado e foi corrigido

- **O que o Cloudflare não faz igual.** O relógio não anda enquanto o código roda, e o servidor está em UTC.
  **Correção:** o script é interrompido por contagem de passos, e o motor faz as contas de dia e hora no fuso
  recebido.
- **Estado local do Wrangler no git.** Arquivos de teste local foram junto em um commit, em repositório público.
  Foram conferidos (sem senhas ou chaves), saíram do git e a pasta entrou no `.gitignore`. O histórico não foi
  reescrito.
- **Resto de teste na tela Hoje.** Um registro de um fluxo de teste apareceu no celular. Foi apagado.
- **Várias branches.** Geraram confusão. Desde então, branch nova só avisando o dono.

---

## 23/12, parte 2: log de eventos e Nodes novos

### O que fizemos

- O desenho dos Nodes passou por várias versões antes do código. Ficaram três tipos: **Trigger Node** e
  **Action Node**, de cada plugin, e o **Node** comum, com entrada, código e saída.
- **Log de eventos** do Prumo (`packages/event-log`): a mudança e o evento são gravados juntos, e os fluxos
  passam a ler dele ([ADR 0016](../adr/0016-log-de-eventos.md)).
- **Atividade** na tela Hoje, lida do log.
- Nodes novos com o plugin Tarefa ([ADR 0017](../adr/0017-nodes-e-plugin-de-tarefa.md)), depois Milestone, Horário e
  Aviso ([ADR 0019](../adr/0019-plugins-milestone-horario-e-aviso.md)).
- **Google Agenda** ([ADR 0018](../adr/0018-servicos-de-fora-e-agenda.md)) e **GitHub**
  ([ADR 0020](../adr/0020-plugin-do-github.md)), em um sistema próprio para serviços de fora, separado do log.

### O que deu certo

- A lista Atividade apareceu no celular com as tarefas criadas pelo chat.
- Construir em paralelo, com uma branch temporária (`tramaflow-nodes`) autorizada pelo dono.

### O que deu errado e foi corrigido

| O que houve | Causa | Correção |
|---|---|---|
| A migração do banco não rodou | O pedido de confirmação do Supabase vence em 60 s e venceu | Nada tinha mudado; repetida com o dono acompanhando |
| Salvar e testar fluxo davam "tente de novo" (desde cerca de 17h15) | A API publicou os Nodes novos com o app antigo no celular | APK compatível instalado às 17h28 |
| O Node não recebia os campos do Trigger | Ligar um Node solto não preenchia a entrada | Passou a preencher ao ligar. **Não resolveu tudo** (linha abaixo) |
| O Node continuou "presumindo" campos | O Trigger de Tarefa usava um exemplo fixo, qualquer que fosse a tarefa | Mostra os dados da tarefa escolhida; botão **Reler entrada**, ideia do dono, sem atualizar em cascata |
| "Falta o return" com um `return` escrito | O retorno não era um objeto, e a mensagem era falsa | A mensagem diz que o retorno é um objeto, com exemplo |
| Erro antigo preso na tela | O teste mantinha o resultado anterior quando falhava | Não mostra resultado antigo; formato desconhecido pede para atualizar o app |
| Ao ligar o fluxo, não dizia o que faltava | Mensagem genérica | Diz o Node, o campo e os nomes que chegam, e abre o Node |

A aba **Sai** também passou a ler os campos do `return`. Na última correção, saiu a opção de criar ou renomear
campo de entrada à mão.

**Regra que fica:** mudança de formato na API só vai para a `stage` com o APK novo pronto junto.

### Onde paramos (23/12, à noite)

- APK com tudo, inclusive "Reler entrada", **instalado no celular**. O dono ainda não confirmou o resultado, e a
  última correção foi testada só no navegador.
- **GitHub:** falta rodar a migração `0014` no Supabase e criar a chave no GitHub. Só testado com dados
  simulados.
- **Google Agenda:** falta o acesso no Google Cloud. Só testada com dados simulados.
- Saíram, seguindo o desenho aprovado: "qualquer milestone", criar tarefa já concluída e aviso marcado para
  depois.
- Um teste antigo do app ("acordar a API") continua falhando.
- O PR 45 (`stage` para `main`) segue aberto.

### Aba Conexões (23/12, fim da noite)

- **Feito:** a tela Flow ganhou a terceira aba, "Conexões", com os cartões da Google Agenda e do GitHub, que
  saíram da aba Fluxos. O Node sem conta conectada aponta para ela.
- **Não testado:** no celular. Precisa de APK novo.

### Tema claro ou escuro (24/12)

- **Errado:** depois dos temas Carvão, Petróleo e Névoa, a janela Aparência só oferecia opções do escuro e não
  havia como escolher o claro.
- **Corrigido:** a janela ganhou o tema "Do celular" (padrão), "Claro" ou "Escuro", guardado no aparelho. Os
  ícones das barras do sistema acompanham a escolha.
- **Não testado:** no celular. Precisa de APK novo.

## 24/12 — Planilhas e Drive

- **Feito:** Actions de criar planilha, adicionar linha e criar arquivo de texto, na mesma conta Google da
  Agenda, com a permissão `drive.file` (ADR 0021). Sem migração.
- **Deu certo:** lint, tipos e os testes que não precisam de banco, menos o antigo "acordar a API".
- **Falta:** testar com o Google de verdade e no celular, e gerar o APK.
