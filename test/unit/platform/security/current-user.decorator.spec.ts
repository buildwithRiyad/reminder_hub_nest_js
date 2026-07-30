import { DomainException } from '../../../../src/platform/errors/domain.exception';
import { ErrorCode } from '../../../../src/platform/errors/error-codes';
import { getAuthenticatedUserFromRequest } from '../../../../src/platform/security/decorators/current-user.decorator';

describe('current-user ownership boundary', () => {
  const owner = Object.freeze({
    id: 'user-owner',
    email: 'owner@example.com',
    name: 'Owner',
  });

  it('uses the authenticated owner and ignores a foreign route parameter', () => {
    const request = {
      user: owner,
      params: {
        userId: 'user-foreign',
      },
    };

    expect(getAuthenticatedUserFromRequest(request)).toBe(owner);
    expect(getAuthenticatedUserFromRequest(request).id).toBe('user-owner');
  });

  it('rejects a request without a valid authenticated user', () => {
    const readUnauthenticatedUser = (): void => {
      getAuthenticatedUserFromRequest({
        user: {
          id: 'user-owner',
          email: 'owner@example.com',
        },
      });
    };

    expect(readUnauthenticatedUser).toThrow(DomainException);

    try {
      readUnauthenticatedUser();
    } catch (error: unknown) {
      expect(error).toMatchObject({
        code: ErrorCode.AuthenticationRequired,
        statusCode: 401,
      });
    }
  });
});
