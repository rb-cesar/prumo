/*
 * Como um bloco se apresenta: o que ele faz e o que se preenche nele. É daqui que saem o "+" do editor,
 * o formulário do passo e o que a assistente sabe montar.
 */

/** O que se preenche num ajuste, e como ele é guardado. */
export type ParamKind =
  /** Um texto, que pode misturar o que se escreve com `{dados}`. */
  | "text"
  /** Um texto escrito, sem dados; vazio é `null`. */
  | "plain"
  /** Um texto, data, hora ou número: escrito ou um `{dado}` sozinho. */
  | "text-value"
  | "date"
  | "time"
  | "number"
  /** Uma linha por coluna da planilha ou por linha do arquivo. */
  | "rows"
  /** Uma das opções descritas. */
  | "choice"
  | "flag"
  /** Uma hora do dia, `HH:MM`, sem dados. */
  | "clock"
  | "weekdays"
  /** Uma agenda ou planilha da conta ligada. */
  | "calendar"
  | "spreadsheet"
  | "repository"
  /** O id de uma tarefa ou de um milestone. */
  | "task-id"
  | "milestone-id"
  /** Em qual tarefa agir: a do começo, uma escolhida ou a de um dado. */
  | "task-target"
  /** Em qual milestone agir: um escolhido ou o de um dado. */
  | "milestone-target"
  /* A Condição: o dado olhado, como comparar e com o quê. */
  | "arriving-field"
  | "comparison"
  | "operand";

export type ParamDescription = {
  /** Onde fica nos ajustes; um ponto entra num objeto (`filter.money`). */
  name: string;
  label: string;
  kind: ParamKind;
  /** Sem ele a ação não funciona. */
  required?: true;
  /** Só em `choice`: valor guardado → como se diz. O valor `""` é "nenhum" e vira `null`. */
  options?: Readonly<Record<string, string>>;
  /** As opções de `choice` são números. */
  isNumeric?: true;
  /** Um exemplo do que escrever. */
  example?: string;
  multiline?: true;
  /** Só em `rows`: como se chama cada linha. */
  itemLabel?: string;
  /** Como se chama não escolher nada, quando isso vale. */
  noneLabel?: string;
  /** Só aparece quando os ajustes pedem. */
  when?: (settings: Readonly<Record<string, unknown>>) => boolean;
};

export type ActionDescription = {
  /** O valor de `operation`; num bloco de uma coisa só, o nome dela. */
  operation: string;
  title: string;
  /** Para que serve, numa frase. */
  purpose: string;
  params: readonly ParamDescription[];
  /** A frase curta do que foi preenchido, quando o nome da ação diz pouco. */
  summarize?: (settings: Readonly<Record<string, unknown>>) => string;
  /** Ajustes de partida, além da própria operação. */
  preset?: Readonly<Record<string, unknown>>;
  /** Se nasce pedindo o ok: o que muda ou apaga lá fora. */
  asksFirst?: boolean;
  /** O que apaga: pedido na hora, também espera o ok. */
  deletes?: true;
  /** O ajuste que recebe a lista para agir item por item; sem ele, a ação não é por item. */
  listKey?: "list" | "each";
  /** Ajustes que já saem preenchidos quando o dado está chegando: ajuste → nome do dado. */
  fills?: Readonly<Record<string, string>>;
};
