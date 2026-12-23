/**
 * O formato do catálogo da IA (ADR 0004): a descrição de cada pedido para quem vai fazê-lo, no caso a
 * IA. São só dados. Quem executa é o service, e é nele que ficam as regras.
 */

import type { PlanDraft } from "../../schemas/plan-draft.schema.ts";

/** O que o rascunho do chat aceita que a IA peça. */
export type ActionName = Exclude<PlanDraft["items"][number]["action"], "unsupported">;

/** De onde vêm as opções de uma escolha: os dados da pessoa. */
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
  /** As opções vêm dos dados da pessoa ou de uma lista fixa. */
  | { readonly type: "choice"; readonly options: ChoiceSource | readonly string[] }
);

export type CatalogEntry<Name extends ActionName> = {
  readonly name: Name;
  /** Para que o pedido serve, dito para a IA. */
  readonly description: string;
  /** `card` espera a confirmação da pessoa; `background` roda sem cartão. */
  readonly behavior: "card" | "background";
  /** O que a IA informa. O que a API completa sozinha (como o id) não entra. */
  readonly parameters: Readonly<Record<string, CatalogParameter>>;
};

/** Os pedidos que um assunto oferece à IA. */
export type Catalog<Name extends ActionName> = readonly CatalogEntry<Name>[];
