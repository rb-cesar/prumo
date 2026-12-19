# 0007 — Arquitetura em camadas

- **Data:** 2026-12-04
- **Status:** aceita. Substitui os ADRs 0005 e 0006; no 0003, a regra em classe de domínio; no 0004, as actions como peça própria. Os lugares do front-end são os do ADR 0008. As pastas e os hooks de cada tela são os do ADR 0009. O que a tela pode importar é do ADR 0010. Pelo ADR 0011, o código fica em `apps/mobile/src/` e as camadas passam para a API, em etapas.
- **Referências:** `doc/standards/PADRAO-NUCLEO.md` §2, §3.6, §8.4 e §8.5; `doc/standards/PADRAO-FRONTEND.md` §6 e §12; o projeto `product-catalog-node`, do dono do produto, usado como molde

## Contexto

O dono do produto quer o Prumo numa arquitetura em camadas conhecida, que também sirva para divulgar
conhecimento. Não há servidor nem API: quem faz os pedidos é a tela.

## Decisão

```
pages/<tela>/  →  controllers/  →  services/  →  repositories/  →  infra/database/
                                       ↓
                                    schemas/
```

```
src/
  main.tsx              liga o mundo real: banco, repositories e services
  app.tsx               o app
  routes/               qual endereço abre cada tela
  pages/
    _shared/            components/ e views/ usados por mais de uma tela
    <tela>/
      <tela>-page.tsx   desenha a tela
      components/       pedaços visuais da tela
      views/            prepara o que a tela mostra
      hooks/            use-<tela>-page.ts, o estado da tela
  controllers/          <assunto>.controller.ts: grupos de hooks
  services/             <responsabilidade>.service.ts: as regras de negócio
  repositories/         <dado>.repository.ts: a ponte com o banco
  schemas/              <assunto>.schema.ts: o formato dos dados, com Zod
  helpers/              ferramentas de uso geral
  infra/
    chat-engines/       o contrato do motor do chat e os motores
    database/           o banco do aparelho, o do navegador, o dos testes e as migrações
    clock.ts, system-clock.ts, fixed-clock.ts
  styles/               a aparência do app
```

| Pergunta | Onde fica |
|---|---|
| É o formato de um dado, ou se confere olhando só o registro? | `schemas/` |
| Depende de hoje ou de outros registros? É uma conta ou uma ação? | `services/` |
| Lê ou grava no banco? | `repositories/` |
| Liga um service ao React (consulta, gravação)? | `controllers/` |
| Só decide como aparece (texto, formato, largura de barra)? | `views/` da tela |
| Mais de uma tela usa a mesma peça? | `pages/_shared/` |
| Fala com o mundo de fora (banco, modelo, relógio)? | `infra/` |
| Serve a qualquer camada e não conhece nenhuma? | `helpers/` |

### Camadas

- **Dados no schema, comportamento no service.** Um registro é um dado simples e imutável, não um objeto com
  métodos.
- **Service** é uma classe sem estado, que herda de `ServiceBase`, um por responsabilidade (não um por tela).
  Recebe repositórios, relógio, gerador de id e outros services pelo construtor.
- **Só os services gravam.** Ler do banco e gravar passa pelos controllers; para **contas**, as `views/` e o
  `use-<tela>-page` chamam o service direto.
- **Pedido recusado** é um `ApplicationError` (`ValidationError`, `NotFoundError`) com o motivo nomeado.
  O controller o transforma em `{ ok: false, reason }` com `handleError`; falha inesperada continua sendo
  lançada.
- **Repository:** um por tipo de dado: o tipo `XRepository` e as classes `SqliteXRepository` e
  `InMemoryXRepository` (a dos testes). Não há SQL fora dele.
- **Controller:** grupo de hooks do TanStack Query. **Todo hook de `controllers/` termina em `Controller`**, e as
  chaves das consultas ficam nele.
- **Tela:** a página só desenha; `use-<tela>-page` cuida do estado dela.

### Pastas e nomes

- O nome do arquivo diz a camada. O que é base de uma camada começa com `_` (`_service.base.ts`).
- **Sem subpastas** em `controllers/`, `services/`, `repositories/` e `schemas/`. Sem `index.ts`.
- `views/` é TypeScript sem React. Peça nasce na tela e vai para `_shared/` quando outra precisar.
- Uma tela não importa de outra.
- Os testes ficam ao lado do código.
- O catálogo da IA fica em `schemas/<assunto>-catalog.schema.ts` (`doc/design/pedidos.md`).
- Na `infra/`, como no ADR 0006: o que tem comportamento é classe; os contratos são tipos.

### O que o lint barra

React fica fora de `views/`, `services/`, `repositories/`, `schemas/` e `helpers/`. E as importações contra a
direção: `services/` não importa controllers nem telas; `repositories/`, nem services; `schemas/` só usa
`helpers/`; `helpers/` não conhece camada nenhuma.

## Consequências

- Deixam de existir `actions/`, `domain/`, `shared/` e `app/`.
- O banco não mudou. O texto enviado ao modelo treinado também não, então não pede treino novo.
- A cópia do padrão em `doc/standards/` não muda. Onde ela e este registro diferem, vale este registro.
- ADRs anteriores e o diário citam os caminhos da época.
