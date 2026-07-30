import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { validate as isUuid, v4 as uuidV4, version } from 'uuid';

export const REQUEST_ID_HEADER = 'x-request-id';

export interface RequestWithRequestId extends Request {
  requestId: string;
}

function isUuidV4(value: string): boolean {
  return isUuid(value) && version(value) === 4;
}

export function getOrCreateRequestId(
  request: Request | RequestWithRequestId,
  response?: Response,
): string {
  const existingRequestId =
    'requestId' in request ? request.requestId : undefined;
  const incomingRequestId = request.header(REQUEST_ID_HEADER);
  const requestId =
    typeof existingRequestId === 'string' && isUuidV4(existingRequestId)
      ? existingRequestId
      : typeof incomingRequestId === 'string' && isUuidV4(incomingRequestId)
        ? incomingRequestId
        : uuidV4();

  Object.assign(request, { requestId });
  response?.setHeader(REQUEST_ID_HEADER, requestId);

  return requestId;
}

export function getSafeRequestPath(request: Request): string {
  if (typeof request.path === 'string' && request.path.length > 0) {
    return request.path;
  }

  const url = request.url.split('?', 1)[0];
  return url === undefined || url.length === 0 ? '/' : url;
}

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  public use(request: Request, response: Response, next: NextFunction): void {
    getOrCreateRequestId(request, response);
    next();
  }
}
