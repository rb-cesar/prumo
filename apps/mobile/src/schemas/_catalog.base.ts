/**
 * O formato do catálogo da IA (ADR 0004): a descrição de cada pedido para quem vai fazê-lo, no caso a
 * IA. São só dados, que existem com o app rodando. Quem executa é o service, e é nele que ficam as
 * regras.
 */

/** De onde vêm as opções de uma escolha: dados da pessoa, que só o app conhece. */
export type ChoiceSource = "envelopeNames";

/** Um dado que quem pede informa. */
export type CatalogParameter = {
  /** O que informar, dito para a IA. */
  readonly description: string;
  /** Necessário para confirmar. Quem pede pode deixar vazio, e o cartão pede à pessoa. */
  readonly required: boolean;
} & (
  | { readonly type: "text" }
  | { readonly type: "number" }
  | { readonly type: "boolean" }
  /** As opções vêm de dados da pessoa, que só o app conhece, ou de uma lista fixa. */
  | { readonly type: "choice"; readonly options: ChoiceSource | readonly string[] }
);

export type CatalogEntry<Name extends string> = {
  readonly name: Name;
  /** Para que o pedido serve, dito para a IA. */
  readonly description: string;
  /** `card` espera a confirmação da pessoa; `background` roda sem cartão. */
  readonly behavior: "card" | "background";
  /** O que a IA informa. O que o app completa sozinho (como o id) não entra. */
  readonly parameters: Readonly<Record<string, CatalogParameter>>;
};

/** Os pedidos que um assunto oferece à IA. Nem todo método do service precisa estar aqui. */
export type Catalog<Name extends string> = readonly CatalogEntry<Name>[];
