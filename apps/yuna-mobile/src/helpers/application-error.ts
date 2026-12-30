/**
 * Erro esperado do app: um pedido que não pode ser atendido, com o motivo nomeado. A tela traduz o
 * motivo em texto. Falha inesperada (banco, programação) não é um destes.
 */
export abstract class ApplicationError<Reason extends string = string> extends Error {
  readonly reason: Reason;

  protected constructor(reason: Reason) {
    super(reason);
    this.name = new.target.name;
    this.reason = reason;
  }
}

/** O que foi pedido não vale: o formato está errado ou uma regra não deixa. */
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

/** A API não respondeu, ou falhou ao responder. */
export class ApiUnavailableError extends ApplicationError<"api-unavailable"> {
  constructor() {
    super("api-unavailable");
  }
}

/** A API não aceitou a chave de acesso. */
export class AccessDeniedError extends ApplicationError<"invalid-access-key"> {
  constructor() {
    super("invalid-access-key");
  }
}
