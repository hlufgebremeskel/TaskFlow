import {
  CookieSameSite,
  Environment,
  validateDatabaseEnv,
  validateEnv,
} from './env.validation';

describe('validateEnv', () => {
  const validDbConfig = {
    NODE_ENV: 'development',
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_USERNAME: 'postgres',
    DB_PASSWORD: 'secret-password',
    DB_NAME: 'taskflow',
    DB_SSL: 'false',
  };

  const validFullConfig = {
    ...validDbConfig,
    PORT: '3000',
    API_PREFIX: 'api',
    CORS_ORIGIN: 'http://localhost:5173',
    JWT_ACCESS_SECRET: 'a-very-secure-access-secret-at-least-32-chars',
    JWT_ACCESS_EXPIRES_IN: '15m',
    JWT_REFRESH_SECRET: 'a-very-secure-refresh-secret-at-least-32-chars',
    JWT_REFRESH_EXPIRES_IN: '7d',
    COOKIE_SECURE: 'false',
    COOKIE_SAME_SITE: 'lax',
    BCRYPT_SALT_ROUNDS: '12',
  };

  it('should validate database variables independently for migrations', () => {
    const result = validateDatabaseEnv(validDbConfig);
    expect(result.NODE_ENV).toBe(Environment.Development);
    expect(result.DB_PORT).toBe(5432);
    expect(result.DB_SSL).toBe(false);
  });

  it('should validate and transform a full server configuration', () => {
    const result = validateEnv(validFullConfig);
    expect(result.PORT).toBe(3000);
    expect(result.COOKIE_SECURE).toBe(false);
    expect(result.COOKIE_SAME_SITE).toBe(CookieSameSite.Lax);
    expect(result.BCRYPT_SALT_ROUNDS).toBe(12);
  });

  it('should correctly convert DB_SSL="true" to boolean true', () => {
    const result = validateEnv({ ...validFullConfig, DB_SSL: 'true' });
    expect(result.DB_SSL).toBe(true);
  });

  it('should fail fast when required DB_PASSWORD is missing', () => {
    const missingPassword: Record<string, unknown> = { ...validFullConfig };
    delete missingPassword.DB_PASSWORD;
    expect(() => validateEnv(missingPassword)).toThrow(
      /Environment validation failed: .*DB_PASSWORD/,
    );
  });

  it('should fail fast when JWT_ACCESS_SECRET is shorter than 32 characters', () => {
    expect(() =>
      validateEnv({ ...validFullConfig, JWT_ACCESS_SECRET: 'short' }),
    ).toThrow(/Environment validation failed: .*JWT_ACCESS_SECRET/);
  });

  it('should fail when PORT is out of valid range', () => {
    expect(() => validateEnv({ ...validFullConfig, PORT: '70000' })).toThrow(
      /Environment validation failed: .*PORT/,
    );
  });
});
