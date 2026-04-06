import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export interface Config {
  baseUrl: string;
  admin: {
    email: string;
    password: string;
  };
  timeout: number;
  retryCount: number;
  rateLimit: {
    maxRequests: number;
    windowMs: number;
  };
}

export const config: Config = {
  baseUrl: process.env.BASE_URL || 'https://serverest.dev',
  admin: {
    email: process.env.ADMIN_EMAIL || 'teste@example.com',
    password: process.env.ADMIN_PASSWORD || 'teste',
  },
  timeout: parseInt(process.env.TEST_TIMEOUT || '60000', 10),
  retryCount: parseInt(process.env.RETRY_COUNT || '2', 10),
  rateLimit: {
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
  },
};

/**
 * Get configuration for specific environment
 */
export function getEnvConfig(env: string = 'dev'): Config {
  const envFile = env === 'prod' ? '.env.production' : `.env.${env}`;
  dotenv.config({ path: path.resolve(__dirname, `../../${envFile}`) });

  return {
    ...config,
    baseUrl: process.env.BASE_URL || config.baseUrl,
  };
}