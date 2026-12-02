/**
 * O formato do catálogo de actions (ADR 0004): a descrição de cada action para quem vai pedi-la, no
 * caso a IA. São só dados, que existem com o app rodando. Quem executa é o grupo de actions, e as
 * regras de negócio continuam no `domain/`.
 */

/** De onde vêm as opções de uma escolha: dados da pessoa, que só o app conhece. */
export type ChoiceSource = "envelopeNames";

/** Um dado que quem pede informa. */
export type ActionParameter = {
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

export type ActionDescription<Name extends string> = {
  readonly name: Name;
  /** Para que a action serve, dito para a IA. */
  readonly description: string;
  /** `card` espera a confirmação da pessoa; `background` roda sem cartão. */
  readonly behavior: "card" | "background";
  /** O que a IA informa. O que o app completa sozinho (como o id) não entra. */
  readonly parameters: Readonly<Record<string, ActionParameter>>;
};

/** As actions que um grupo oferece. Nem toda action do grupo precisa estar aqui. */
export type ActionCatalog<Name extends string> = readonly ActionDescription<Name>[];
