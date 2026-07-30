import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { CurrentUser as AuthenticatedUser } from '../../../contracts';
import { DomainException } from '../../errors/domain.exception';
import { ErrorCode } from '../../errors/error-codes';

interface RequestWithUser {
  readonly user?: unknown;
}

function isAuthenticatedUser(value: unknown): value is AuthenticatedUser {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate['id'] === 'string' &&
    candidate['id'].length > 0 &&
    typeof candidate['email'] === 'string' &&
    candidate['email'].length > 0 &&
    typeof candidate['name'] === 'string'
  );
}

export function getAuthenticatedUserFromRequest(
  request: RequestWithUser,
): AuthenticatedUser {
  if (!isAuthenticatedUser(request.user)) {
    throw new DomainException(ErrorCode.AuthenticationRequired);
  }

  return request.user;
}

export const CurrentUser = createParamDecorator<never, AuthenticatedUser>(
  (_data: never, context: ExecutionContext): AuthenticatedUser =>
    getAuthenticatedUserFromRequest(
      context.switchToHttp().getRequest<RequestWithUser>(),
    ),
);

export const CurrentUserId = createParamDecorator<never, string>(
  (_data: never, context: ExecutionContext): string =>
    getAuthenticatedUserFromRequest(
      context.switchToHttp().getRequest<RequestWithUser>(),
    ).id,
);
