import type { ValidationError } from 'class-validator';

import {
  DomainException,
  type PublicErrorDetails,
} from '../../errors/domain.exception';
import { ErrorCode } from '../../errors/error-codes';

function collectValidationErrors(
  errors: readonly ValidationError[],
  parentPath: string,
  details: Record<string, readonly string[]>,
): void {
  for (const error of errors) {
    const propertyPath =
      parentPath.length === 0
        ? error.property
        : `${parentPath}.${error.property}`;
    const messages = Object.values(error.constraints ?? {}).sort();

    if (messages.length > 0) {
      details[propertyPath] = messages;
    }

    if (error.children !== undefined && error.children.length > 0) {
      collectValidationErrors(error.children, propertyPath, details);
    }
  }
}

export function mapValidationErrors(
  errors: readonly ValidationError[],
): PublicErrorDetails {
  const details: Record<string, readonly string[]> = {};
  collectValidationErrors(errors, '', details);
  return Object.freeze(details);
}

export function validationExceptionFactory(
  errors: ValidationError[],
): DomainException {
  return new DomainException(ErrorCode.ValidationFailed, {
    details: mapValidationErrors(errors),
  });
}
