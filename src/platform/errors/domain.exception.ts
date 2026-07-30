import { type ErrorCode, getErrorDefinition } from './error-codes';

export type PublicErrorDetails = Readonly<Record<string, readonly string[]>>;

export interface DomainExceptionOptions {
  readonly cause?: unknown;
  readonly details?: PublicErrorDetails;
}

export class DomainException extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly publicMessage: string;
  public readonly details?: PublicErrorDetails;
  public override readonly cause?: unknown;

  public constructor(code: ErrorCode, options: DomainExceptionOptions = {}) {
    const definition = getErrorDefinition(code);
    super(definition.publicMessage);

    this.name = 'DomainException';
    this.code = code;
    this.statusCode = definition.statusCode;
    this.publicMessage = definition.publicMessage;

    if (options.details !== undefined) {
      this.details = Object.freeze({ ...options.details });
    }

    if (options.cause !== undefined) {
      this.cause = options.cause;
    }

    Object.setPrototypeOf(this, new.target.prototype);
  }
}
