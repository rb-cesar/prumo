# 0005 — Organização das pastas

- **Data:** 2026-11-30
- **Status:** substituída pelo ADR 0007. Substituía, no ADR 0003, o lugar das classes de cálculo e exibição e o `index.ts` como porta única. O desenho de `shared/` e de `infra/` tinha sido substituído pelo ADR 0006.
- **Referências:** ADR 0003; `doc/standards/PADRAO-FRONTEND.md` §6 e §11.3

## Decisão

```
src/
  actions/              os pedidos ao app
    <assunto>/          um grupo de actions e o teste dele
  domain/<área>/        só regras, em um único lugar
  repositories/         guarda e busca, um arquivo por assunto
  infra/                parte técnica
  shared/               o que várias telas usam
  pages/<tela>/
    <tela>-page.tsx     desenha a tela
    components/         pedaços visuais da tela
    hooks/              use-<tela>-page.ts, que controla a tela
    views/              prepara o que a tela mostra
```

| Pergunta | Onde fica |
|---|---|
| Continuaria valendo sem a tela? | `src/domain/<área>/` |
| Só decide como aparece (texto, formato, largura de barra)? | `views/` da tela |
| A mesma preparação é usada por mais de uma tela? | `src/shared/<área>/`, ao lado de quem usa |

- **Regra nasce em `src/domain/`**, mesmo que uma tela só a use.
- **`views/` é TypeScript sem React.** Componentes ficam em `components/`. O lint barra React em `domain/` e em
  `views/`.
- **Repositórios:** `XRepository`, `createSqliteXRepository`, `createFakeXRepository` e as chaves das consultas,
  em `repositories/<assunto>.ts`.
- **Hook da tela:** `useXPage`, com as dependências em `XPageDeps`.
- **Actions:** na raiz de `actions/` ficam a classe `ActionGroup` (`action-group.ts`), com o teste, e quem
  reúne os grupos (`app-actions.ts`). Cada grupo é uma classe que herda dela, na sua pasta,
  `actions/<assunto>/`, com `<assunto>-actions.ts` e o teste. Cada action é um método do grupo.
- **Catálogo:** o formato fica na raiz (`action-catalog.ts`); o que cada grupo oferece à IA fica na pasta
  dele, em `<assunto>-catalog.ts`, com o teste. São dados, não classes.
- **Classes** continuam como no ADR 0003, uma por conceito e um arquivo por classe.
- **Sem `index.ts`** em `domain/` e `views/`: cada import aponta para o arquivo.
- Uma pasta só existe quando há o que guardar nela. Os testes ficam ao lado do código.

## Consequências

- Copiar na segunda tela e compartilhar na terceira (§6.3) continua valendo para **componentes**, não para
  regras.
- `domain/` não importa telas, repositórios nem `infra/`. Usa os utilitários puros de data em `shared/`.
- Formatar um valor (`Money`) e o nome de um ciclo (`Cycle.label`) continuam nas classes do `domain/`.
- A cópia do padrão em `doc/standards/` não muda. Onde ela e este registro diferem, vale este registro.
- ADRs anteriores e o diário citam os caminhos da época.
