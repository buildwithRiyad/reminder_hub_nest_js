import {
  ArgumentsHost,
  Catch,
  HttpException,
  Inject,
  type ExceptionFilter,
  type LoggerService,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';

import {
  DomainException,
  type PublicErrorDetails,
} from '../../errors/domain.exception';
import {
  ErrorCode,
  getErrorCodeForHttpStatus,
  getErrorDefinition,
} from '../../errors/error-codes';
import type { ApiErrorEnvelopeDto } from '../dto';
import {
  getOrCreateRequestId,
  getSafeRequestPath,
} from '../middleware/request-id.middleware';

interface MappedException {
  readonly code: ErrorCode;
  readonly statusCode: number;
  readonly publicMessage: string;
  readonly details?: PublicErrorDetails;
}

function mapException(exception: unknown): MappedException {
  if (exception instanceof DomainException) {
    return {
      code: exception.code,
      statusCode: exception.statusCode,
      publicMessage: exception.publicMessage,
      ...(exception.details === undefined
        ? {}
        : { details: exception.details }),
    };
  }

  if (exception instanceof HttpException) {
    const statusCode = exception.getStatus();
    const code = getErrorCodeForHttpStatus(statusCode);
    const definition = getErrorDefinition(code);

    return {
      code,
      statusCode,
      publicMessage: definition.publicMessage,
    };
  }

  const definition = getErrorDefinition(ErrorCode.InternalError);

  return {
    code: ErrorCode.InternalError,
    statusCode: definition.statusCode,
    publicMessage: definition.publicMessage,
  };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  public constructor(
    @Inject(WINSTON_MODULE_NEST_PROVIDER)
    private readonly logger: LoggerService,
  ) {}

  public catch(exception: unknown, host: ArgumentsHost): void {
    const httpContext = host.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();
    const mappedException = mapException(exception);
    const requestId = getOrCreateRequestId(request, response);
    const path = getSafeRequestPath(request);
    const error = {
      code: mappedException.code,
      message: mappedException.publicMessage,
      ...(mappedException.details === undefined
        ? {}
        : { details: mappedException.details }),
    };
    const envelope: ApiErrorEnvelopeDto = {
      success: false,
      error,
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
        path,
      },
    };
    const logMetadata = {
      context: GlobalExceptionFilter.name,
      requestId,
      method: request.method,
      path,
      statusCode: mappedException.statusCode,
      errorCode: mappedException.code,
      exceptionType:
        exception instanceof Error ? exception.name : 'NonErrorThrownValue',
    };

    if (mappedException.statusCode >= 500) {
      this.logger.error('HTTP request failed', logMetadata);
    } else {
      this.logger.warn('HTTP request rejected', logMetadata);
    }

    response.status(mappedException.statusCode).json(envelope);
  }
}
