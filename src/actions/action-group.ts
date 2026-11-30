/**
 * Actions (ADR 0004): um pedido com nome e parâmetros, que pode ser recusado. Cada grupo é uma
 * instância própria, com o seu mapa de tipos, que liga cada nome aos parâmetros dele. Cada action
 * tem exatamente um executor.
 */

/** O que uma action devolve: deu certo, ou o motivo da recusa. Erro inesperado é lançado. */
export type ActionResult<Output, Reason> =
  | { ok: true; output: Output }
  | { ok: false; reason: Reason };

/** O que se declara de cada action no mapa do grupo. */
export type ActionContract = { parameters: unknown; output: unknown; reason: string };

export type ActionHandler<Contract extends ActionContract> = (
  parameters: Contract["parameters"],
) => Promise<ActionResult<Contract["output"], Contract["reason"]>>;

/** Um grupo de actions, vazio até que cada uma seja cadastrada. Cada grupo do app herda desta. */
export class ActionGroup<Actions extends Record<string, ActionContract>> {
  private readonly handlers: { [Name in keyof Actions]?: ActionHandler<Actions[Name]> } = {};

  /** Cadastra o executor da action. Cadastrar o mesmo nome de novo é falha de programação. */
  register<Name extends keyof Actions>(name: Name, handler: ActionHandler<Actions[Name]>): void {
    if (this.handlers[name] !== undefined) {
      throw new Error(`Action já cadastrada: ${String(name)}`);
    }
    this.handlers[name] = handler;
  }

  /** Pede a action. Chamar uma sem executor é falha de programação: lança, não devolve recusa. */
  async run<Name extends keyof Actions>(name: Name, parameters: Actions[Name]["parameters"]) {
    const handler: ActionHandler<Actions[Name]> | undefined = this.handlers[name];
    if (handler === undefined) throw new Error(`Action sem executor: ${String(name)}`);
    return handler(parameters);
  }

  has(name: keyof Actions): boolean {
    return this.handlers[name] !== undefined;
  }
}
