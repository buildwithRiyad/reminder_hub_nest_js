import { HttpStatus } from '@nestjs/common';

export enum ErrorCode {
  BadRequest = 'BAD_REQUEST',
  ValidationFailed = 'VALIDATION_FAILED',
  AuthenticationRequired = 'AUTHENTICATION_REQUIRED',
  InvalidCredentials = 'INVALID_CREDENTIALS',
  AccessDenied = 'ACCESS_DENIED',
  ResourceNotFound = 'RESOURCE_NOT_FOUND',
  UserNotFound = 'USER_NOT_FOUND',
  EventNotFound = 'EVENT_NOT_FOUND',
  ReminderRuleNotFound = 'REMINDER_RULE_NOT_FOUND',
  ScheduledMessageNotFound = 'SCHEDULED_MESSAGE_NOT_FOUND',
  EmailAccountNotFound = 'EMAIL_ACCOUNT_NOT_FOUND',
  ResourceConflict = 'RESOURCE_CONFLICT',
  EmailAlreadyExists = 'EMAIL_ALREADY_EXISTS',
  DeliveryFailed = 'DELIVERY_FAILED',
  ProviderUnavailable = 'PROVIDER_UNAVAILABLE',
  RateLimitExceeded = 'RATE_LIMIT_EXCEEDED',
  InternalError = 'INTERNAL_ERROR',
}

export interface ErrorDefinition {
  readonly statusCode: HttpStatus;
  readonly publicMessage: string;
}

export const ERROR_DEFINITIONS = Object.freeze({
  [ErrorCode.BadRequest]: {
    statusCode: HttpStatus.BAD_REQUEST,
    publicMessage: 'The request could not be processed.',
  },
  [ErrorCode.ValidationFailed]: {
    statusCode: HttpStatus.BAD_REQUEST,
    publicMessage: 'One or more fields are invalid.',
  },
  [ErrorCode.AuthenticationRequired]: {
    statusCode: HttpStatus.UNAUTHORIZED,
    publicMessage: 'Authentication is required.',
  },
  [ErrorCode.InvalidCredentials]: {
    statusCode: HttpStatus.UNAUTHORIZED,
    publicMessage: 'The supplied credentials are invalid.',
  },
  [ErrorCode.AccessDenied]: {
    statusCode: HttpStatus.FORBIDDEN,
    publicMessage: 'You do not have permission to perform this action.',
  },
  [ErrorCode.ResourceNotFound]: {
    statusCode: HttpStatus.NOT_FOUND,
    publicMessage: 'The requested resource was not found.',
  },
  [ErrorCode.UserNotFound]: {
    statusCode: HttpStatus.NOT_FOUND,
    publicMessage: 'The requested user was not found.',
  },
  [ErrorCode.EventNotFound]: {
    statusCode: HttpStatus.NOT_FOUND,
    publicMessage: 'The requested event was not found.',
  },
  [ErrorCode.ReminderRuleNotFound]: {
    statusCode: HttpStatus.NOT_FOUND,
    publicMessage: 'The requested reminder rule was not found.',
  },
  [ErrorCode.ScheduledMessageNotFound]: {
    statusCode: HttpStatus.NOT_FOUND,
    publicMessage: 'The requested scheduled message was not found.',
  },
  [ErrorCode.EmailAccountNotFound]: {
    statusCode: HttpStatus.NOT_FOUND,
    publicMessage: 'The requested email account was not found.',
  },
  [ErrorCode.ResourceConflict]: {
    statusCode: HttpStatus.CONFLICT,
    publicMessage: 'The request conflicts with the current resource state.',
  },
  [ErrorCode.EmailAlreadyExists]: {
    statusCode: HttpStatus.CONFLICT,
    publicMessage: 'An account with this email address already exists.',
  },
  [ErrorCode.DeliveryFailed]: {
    statusCode: HttpStatus.BAD_GATEWAY,
    publicMessage: 'The message could not be delivered.',
  },
  [ErrorCode.ProviderUnavailable]: {
    statusCode: HttpStatus.SERVICE_UNAVAILABLE,
    publicMessage: 'A required provider is temporarily unavailable.',
  },
  [ErrorCode.RateLimitExceeded]: {
    statusCode: HttpStatus.TOO_MANY_REQUESTS,
    publicMessage: 'Too many requests. Please try again later.',
  },
  [ErrorCode.InternalError]: {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    publicMessage: 'An unexpected error occurred.',
  },
} satisfies Readonly<Record<ErrorCode, ErrorDefinition>>);

export function getErrorDefinition(code: ErrorCode): ErrorDefinition {
  return ERROR_DEFINITIONS[code];
}

export function getErrorCodeForHttpStatus(statusCode: number): ErrorCode {
  switch (statusCode) {
    case 400:
      return ErrorCode.BadRequest;
    case 401:
      return ErrorCode.AuthenticationRequired;
    case 403:
      return ErrorCode.AccessDenied;
    case 404:
      return ErrorCode.ResourceNotFound;
    case 409:
      return ErrorCode.ResourceConflict;
    case 429:
      return ErrorCode.RateLimitExceeded;
    case 502:
      return ErrorCode.DeliveryFailed;
    case 503:
      return ErrorCode.ProviderUnavailable;
    default:
      return statusCode >= 500 ? ErrorCode.InternalError : ErrorCode.BadRequest;
  }
}
