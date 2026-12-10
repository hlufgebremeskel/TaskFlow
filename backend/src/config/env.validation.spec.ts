import { Environment, validateEnv } from './env.validation';

describe('validateEnv', () => {
  const validConfig = {
    NODE_ENV: 'development',
    PORT: '3000',
    API_PREFIX: 'api',
    CORS_ORIGIN: 'http://localhost:5173',
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_USERNAME: 'postgres',
    DB_PASSWORD: 'secret-password',
    DB_NAME: 'taskflow',
    DB_SSL: 'false',
  };

  it('should validate and transform a valid configuration', () => {
    const result = validateEnv(validConfig);
    expect(result.NODE_ENV).toBe(Environment.Development);
    expect(result.PORT).toBe(3000);
    expect(result.DB_PORT).toBe(5432);
    expect(result.DB_SSL).toBe(false);
  });

  it('should correctly convert DB_SSL="true" to boolean true', () => {
    const result = validateEnv({ ...validConfig, DB_SSL: 'true' });
    expect(result.DB_SSL).toBe(true);
  });

  it('should fail fast when required DB_PASSWORD is missing', () => {
    const missingPassword: Record<string, unknown> = { ...validConfig };
    delete missingPassword.DB_PASSWORD;
    expect(() => validateEnv(missingPassword)).toThrow(
      /Environment validation failed: .*DB_PASSWORD/,
    );
  });

  it('should fail when PORT is out of valid range', () => {
    expect(() => validateEnv({ ...validConfig, PORT: '70000' })).toThrow(
      /Environment validation failed: .*PORT/,
    );
  });
});
