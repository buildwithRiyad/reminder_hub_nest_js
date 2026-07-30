import {
  BadRequestException,
  type ArgumentsHost,
  type CallHandler,
  type ExecutionContext,
  type LoggerService,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import type { Request, Response } from 'express';
import { firstValueFrom, of } from 'rxjs';
import { validate as isUuid } from 'uuid';

import { DomainException } from '../../../../src/platform/errors/domain.exception';
import { ErrorCode } from '../../../../src/platform/errors/error-codes';
import {
  createPaginatedResponse,
  PaginationQueryDto,
} from '../../../../src/platform/http/dto';
import { GlobalExceptionFilter } from '../../../../src/platform/http/filters/global-exception.filter';
import { ResponseEnvelopeInterceptor } from '../../../../src/platform/http/interceptors/response-envelope.interceptor';
import {
  RequestIdMiddleware,
  REQUEST_ID_HEADER,
} from '../../../../src/platform/http/middleware/request-id.middleware';
import {
  mapValidationErrors,
  validationExceptionFactory,
} from '../../../../src/platform/http/pipes/validation-exception.factory';

const REQUEST_ID = '6ba7b810-9dad-4bd1-80b4-00c04fd430c8';
const FIXED_NOW = new Date('2026-07-29T12:00:00.000Z');

interface CapturedLog {
  readonly level: 'error' | 'log' | 'warn';
  readonly message: unknown;
  readonly parameters: readonly unknown[];
}

class CapturingLogger implements LoggerService {
  public readonly entries: CapturedLog[] = [];

  public log(message: unknown, ...parameters: unknown[]): void {
    this.entries.push({ level: 'log', message, parameters });
  }

  public error(message: unknown, ...parameters: unknown[]): void {
    this.entries.push({ level: 'error', message, parameters });
  }

  public warn(message: unknown, ...parameters: unknown[]): void {
    this.entries.push({ level: 'warn', message, parameters });
  }
}

function createRequest(overrides: Partial<Request> = {}): Request {
  return {
    method: 'GET',
    path: '/api/v1/events/foreign-event',
    url: '/api/v1/events/foreign-event?code=oauth-secret',
    header: () => undefined,
    ...overrides,
  } as Request;
}

function createResponseDouble(): {
  readonly response: Response;
  readonly setHeader: jest.Mock;
  readonly status: jest.Mock;
  readonly json: jest.Mock;
} {
  const setHeader = jest.fn();
  const status = jest.fn();
  const json = jest.fn();
  const response = {
    statusCode: 200,
    setHeader,
    status,
    json,
  } as unknown as Response;

  status.mockReturnValue(response);

  return { response, setHeader, status, json };
}

function createExecutionContext(
  request: Request,
  response: Response,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: <T>(): T => request as T,
      getResponse: <T>(): T => response as T,
      getNext: <T>(): T => undefined as T,
    }),
  } as unknown as ExecutionContext;
}

function createArgumentsHost(
  request: Request,
  response: Response,
): ArgumentsHost {
  return createExecutionContext(request, response);
}

describe('common HTTP platform', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  describe('response and pagination success paths', () => {
    it('wraps successful controller data with deterministic metadata', async () => {
      jest.useFakeTimers().setSystemTime(FIXED_NOW);
      const request = createRequest({
        requestId: REQUEST_ID,
      } as Partial<Request>);
      const { response } = createResponseDouble();
      const context = createExecutionContext(request, response);
      const next: CallHandler<{ readonly id: string }> = {
        handle: () => of({ id: 'event-1' }),
      };
      const interceptor = new ResponseEnvelopeInterceptor<{
        readonly id: string;
      }>();

      await expect(
        firstValueFrom(interceptor.intercept(context, next)),
      ).resolves.toEqual({
        success: true,
        data: { id: 'event-1' },
        meta: {
          requestId: REQUEST_ID,
          timestamp: FIXED_NOW.toISOString(),
        },
      });
    });

    it('transforms and validates pagination input', async () => {
      const query = plainToInstance(PaginationQueryDto, {
        page: '2',
        limit: '25',
      });

      await expect(validate(query)).resolves.toEqual([]);
      expect(query.offset).toBe(25);
      expect(createPaginatedResponse([{ id: 'event-26' }], 51, query)).toEqual({
        items: [{ id: 'event-26' }],
        pagination: {
          page: 2,
          limit: 25,
          totalItems: 51,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: true,
        },
      });
    });

    it('rejects pagination metadata that bypassed DTO validation', () => {
      expect(() =>
        createPaginatedResponse([], 0, {
          page: 1,
          limit: 0,
        }),
      ).toThrow(/limit must be a positive safe integer/u);
    });
  });

  describe('validation mapping', () => {
    it('returns stable field messages without target or rejected values', async () => {
      const query = plainToInstance(PaginationQueryDto, {
        page: 'zero',
        limit: '1000',
      });
      const errors = await validate(query);
      const exception = validationExceptionFactory(errors);

      expect(exception).toMatchObject({
        code: ErrorCode.ValidationFailed,
        statusCode: 400,
        publicMessage: 'One or more fields are invalid.',
      });
      expect(exception.details?.['page']).toContain(
        'page must be an integer number',
      );
      expect(exception.details?.['limit']).toContain(
        'limit must not be greater than 100',
      );
      expect(JSON.stringify(exception.details)).not.toContain('1000');
    });

    it('flattens nested validation paths', () => {
      const errors: ValidationError[] = [
        {
          property: 'profile',
          children: [
            {
              property: 'timezone',
              constraints: {
                isTimeZone: 'timezone must be a valid IANA timezone',
              },
            },
          ],
        },
      ];

      expect(mapValidationErrors(errors)).toEqual({
        'profile.timezone': ['timezone must be a valid IANA timezone'],
      });
    });
  });

  describe('request IDs', () => {
    it('preserves a valid caller request ID and returns it in the response', () => {
      const request = createRequest({
        header: ((name: string) =>
          name === REQUEST_ID_HEADER
            ? REQUEST_ID
            : undefined) as Request['header'],
      } as Partial<Request>);
      const { response, setHeader } = createResponseDouble();
      const next = jest.fn();

      new RequestIdMiddleware().use(request, response, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(setHeader).toHaveBeenCalledWith(REQUEST_ID_HEADER, REQUEST_ID);
      expect((request as Request & { requestId: string }).requestId).toBe(
        REQUEST_ID,
      );
    });

    it('replaces an untrusted request ID with a UUID v4', () => {
      const request = createRequest({
        header: (() =>
          'oauth-code-is-not-a-request-id') as unknown as Request['header'],
      });
      const { response, setHeader } = createResponseDouble();

      new RequestIdMiddleware().use(request, response, jest.fn());

      const generatedRequestId = (request as Request & { requestId: string })
        .requestId;

      expect(isUuid(generatedRequestId)).toBe(true);
      expect(generatedRequestId).not.toContain('oauth-code');
      expect(setHeader).toHaveBeenCalledWith(
        REQUEST_ID_HEADER,
        generatedRequestId,
      );
    });
  });

  describe('global failures and ownership-safe 404 responses', () => {
    it('maps a foreign user-owned resource to a safe 404', () => {
      jest.useFakeTimers().setSystemTime(FIXED_NOW);
      const logger = new CapturingLogger();
      const filter = new GlobalExceptionFilter(logger);
      const request = createRequest({
        requestId: REQUEST_ID,
      } as Partial<Request>);
      const { response, status, json } = createResponseDouble();

      filter.catch(
        new DomainException(ErrorCode.EventNotFound),
        createArgumentsHost(request, response),
      );

      expect(status).toHaveBeenCalledWith(404);
      expect(json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: ErrorCode.EventNotFound,
          message: 'The requested event was not found.',
        },
        meta: {
          requestId: REQUEST_ID,
          timestamp: FIXED_NOW.toISOString(),
          path: '/api/v1/events/foreign-event',
        },
      });
      expect(JSON.stringify(json.mock.calls)).not.toContain('oauth-secret');
      expect(logger.entries[0]).toMatchObject({
        level: 'warn',
        message: 'HTTP request rejected',
      });
    });

    it('normalizes framework HTTP exceptions', () => {
      const logger = new CapturingLogger();
      const filter = new GlobalExceptionFilter(logger);
      const request = createRequest({
        requestId: REQUEST_ID,
      } as Partial<Request>);
      const { response, status, json } = createResponseDouble();

      filter.catch(
        new BadRequestException('unsafe internal explanation'),
        createArgumentsHost(request, response),
      );

      expect(status).toHaveBeenCalledWith(400);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: {
            code: ErrorCode.BadRequest,
            message: 'The request could not be processed.',
          },
        }),
      );
      expect(JSON.stringify(json.mock.calls)).not.toContain(
        'unsafe internal explanation',
      );
    });

    it('returns a generic 500 and never logs the thrown secret-bearing message', () => {
      const logger = new CapturingLogger();
      const filter = new GlobalExceptionFilter(logger);
      const request = createRequest({
        requestId: REQUEST_ID,
      } as Partial<Request>);
      const { response, status, json } = createResponseDouble();
      const secret = 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.signature';

      filter.catch(
        new Error(`Database failed with ${secret}`),
        createArgumentsHost(request, response),
      );

      expect(status).toHaveBeenCalledWith(500);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: {
            code: ErrorCode.InternalError,
            message: 'An unexpected error occurred.',
          },
        }),
      );
      expect(JSON.stringify(logger.entries)).not.toContain(secret);
      expect(logger.entries[0]).toMatchObject({
        level: 'error',
        message: 'HTTP request failed',
      });
    });
  });
});
