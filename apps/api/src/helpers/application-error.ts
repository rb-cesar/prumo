/** Erro esperado, com um motivo que o app traduz em texto. */
export abstract class ApplicationError<Reason extends string = string> extends Error {
  readonly reason: Reason;

  protected constructor(reason: Reason) {
    super(reason);
    this.name = new.target.name;
    this.reason = reason;
  }
}

/** Formato errado ou regra não atendida. */
export class ValidationError<Reason extends string = string> extends ApplicationError<Reason> {
  constructor(reason: Reason) {
    super(reason);
  }
}

/** O registro pedido não existe. */
export class NotFoundError<Reason extends string = string> extends ApplicationError<Reason> {
  constructor(reason: Reason) {
    super(reason);
  }
}
