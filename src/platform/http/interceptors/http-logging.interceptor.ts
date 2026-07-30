import {
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  type LoggerService,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

import {
  getOrCreateRequestId,
  getSafeRequestPath,
} from '../middleware/request-id.middleware';

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  public constructor(
    @Inject(WINSTON_MODULE_NEST_PROVIDER)
    private readonly logger: LoggerService,
  ) {}

  public intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    if (context.getType<string>() !== 'http') {
      return next.handle();
    }

    const startedAt = Date.now();
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();
    const requestId = getOrCreateRequestId(request, response);

    return next.handle().pipe(
      tap({
        next: () => {
          this.logger.log('HTTP request completed', {
            context: HttpLoggingInterceptor.name,
            requestId,
            method: request.method,
            path: getSafeRequestPath(request),
            statusCode: response.statusCode,
            durationMs: Math.max(0, Date.now() - startedAt),
          });
        },
      }),
    );
  }
}
