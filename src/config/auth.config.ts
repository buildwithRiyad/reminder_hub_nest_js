import { registerAs } from '@nestjs/config';

import {
  readBooleanEnvironmentVariable,
  readOptionalEnvironmentVariable,
  readRequiredEnvironmentVariable,
} from './environment-variables';

export interface AuthConfiguration {
  jwt: {
    secret: string;
    expiresIn: string;
    cookieName: string;
    cookieSecure: boolean;
  };
  google: {
    enabled: boolean;
    clientId: string | null;
    clientSecret: string | null;
    callbackUrl: string;
  };
}

export const authConfig = registerAs('auth', (): AuthConfiguration => {
  const clientId = readOptionalEnvironmentVariable('GOOGLE_CLIENT_ID');
  const clientSecret = readOptionalEnvironmentVariable('GOOGLE_CLIENT_SECRET');

  return {
    jwt: {
      secret: readRequiredEnvironmentVariable('JWT_SECRET'),
      expiresIn: readRequiredEnvironmentVariable('JWT_EXPIRES_IN'),
      cookieName: readRequiredEnvironmentVariable('JWT_COOKIE_NAME'),
      cookieSecure: readBooleanEnvironmentVariable('JWT_COOKIE_SECURE'),
    },
    google: {
      enabled: clientId !== null && clientSecret !== null,
      clientId,
      clientSecret,
      callbackUrl: readRequiredEnvironmentVariable('GOOGLE_CALLBACK_URL'),
    },
  };
});

export default authConfig;
