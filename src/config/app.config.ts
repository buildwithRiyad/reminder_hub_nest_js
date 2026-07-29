import { registerAs } from '@nestjs/config';

import {
  type ApplicationLogLevel,
  type ApplicationRole,
  type NodeEnvironment,
  readBooleanEnvironmentVariable,
  readIntegerEnvironmentVariable,
  readRequiredEnvironmentVariable,
} from './environment-variables';

export interface AppConfiguration {
  environment: NodeEnvironment;
  role: ApplicationRole;
  port: number;
  apiPrefix: string;
  swaggerEnabled: boolean;
  frontendUrl: string;
  defaultTimezone: string;
  defaultEventTime: string;
  logLevel: ApplicationLogLevel;
  logPretty: boolean;
  throttleTtlMs: number;
  throttleLimit: number;
  authThrottleLimit: number;
}

export const appConfig = registerAs('app', (): AppConfiguration => ({
  environment: readRequiredEnvironmentVariable('NODE_ENV') as NodeEnvironment,
  role: readRequiredEnvironmentVariable('APP_ROLE') as ApplicationRole,
  port: readIntegerEnvironmentVariable('PORT'),
  apiPrefix: readRequiredEnvironmentVariable('API_PREFIX'),
  swaggerEnabled: readBooleanEnvironmentVariable('SWAGGER_ENABLED'),
  frontendUrl: readRequiredEnvironmentVariable('FRONTEND_URL'),
  defaultTimezone: readRequiredEnvironmentVariable('DEFAULT_TIMEZONE'),
  defaultEventTime: readRequiredEnvironmentVariable('DEFAULT_EVENT_TIME'),
  logLevel: readRequiredEnvironmentVariable('LOG_LEVEL') as ApplicationLogLevel,
  logPretty: readBooleanEnvironmentVariable('LOG_PRETTY'),
  throttleTtlMs: readIntegerEnvironmentVariable('THROTTLE_TTL_MS'),
  throttleLimit: readIntegerEnvironmentVariable('THROTTLE_LIMIT'),
  authThrottleLimit: readIntegerEnvironmentVariable('AUTH_THROTTLE_LIMIT'),
}));

export default appConfig;
