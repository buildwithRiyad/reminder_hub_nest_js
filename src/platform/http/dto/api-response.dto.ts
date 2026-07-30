import type { ErrorCode } from '../../errors/error-codes';
import type { PublicErrorDetails } from '../../errors/domain.exception';

export interface ApiResponseMetaDto {
  readonly requestId: string;
  readonly timestamp: string;
}

export interface ApiErrorMetaDto extends ApiResponseMetaDto {
  readonly path: string;
}

export interface ApiSuccessEnvelopeDto<T> {
  readonly success: true;
  readonly data: T;
  readonly meta: ApiResponseMetaDto;
}

export interface ApiErrorDto {
  readonly code: ErrorCode;
  readonly message: string;
  readonly details?: PublicErrorDetails;
}

export interface ApiErrorEnvelopeDto {
  readonly success: false;
  readonly error: ApiErrorDto;
  readonly meta: ApiErrorMetaDto;
}
