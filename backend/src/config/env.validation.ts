import 'reflect-metadata';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
  ValidationError,
} from 'class-validator';

export enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export enum CookieSameSite {
  Strict = 'strict',
  Lax = 'lax',
  None = 'none',
}

/**
 * Database environment variables required by both the NestJS runtime and TypeORM migration CLI.
 */
export class DatabaseEnvVariables {
  @IsOptional()
  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development;

  @IsString()
  @IsNotEmpty()
  DB_HOST: string = 'localhost';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  DB_PORT: number = 5432;

  @IsString()
  @IsNotEmpty()
  DB_USERNAME!: string;

  @IsString()
  @IsNotEmpty()
  DB_PASSWORD!: string;

  @IsString()
  @IsNotEmpty()
  DB_NAME!: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') return value.toLowerCase() === 'true';
    return false;
  })
  @IsBoolean()
  DB_SSL: boolean = false;
}

/**
 * Full application environment variables required when booting the NestJS API server.
 */
export class EnvironmentVariables extends DatabaseEnvVariables {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  API_PREFIX: string = 'api';

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  CORS_ORIGIN: string = 'http://localhost:5173';

  @IsString()
  @MinLength(32)
  JWT_ACCESS_SECRET!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d+(ms|s|m|h|d)?$/i, {
    message:
      'JWT_ACCESS_EXPIRES_IN must be a valid duration such as 15m or 900s',
  })
  JWT_ACCESS_EXPIRES_IN: string = '15m';

  @IsString()
  @MinLength(32)
  JWT_REFRESH_SECRET!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d+(ms|s|m|h|d)?$/i, {
    message:
      'JWT_REFRESH_EXPIRES_IN must be a valid duration such as 7d or 24h',
  })
  JWT_REFRESH_EXPIRES_IN: string = '7d';

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') return value.toLowerCase() === 'true';
    return false;
  })
  @IsBoolean()
  COOKIE_SECURE: boolean = false;

  @IsOptional()
  @IsEnum(CookieSameSite)
  COOKIE_SAME_SITE: CookieSameSite = CookieSameSite.Lax;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(8)
  @Max(15)
  BCRYPT_SALT_ROUNDS: number = 12;
}

function formatValidationErrors(errors: ValidationError[]): string {
  return errors
    .map((error) => {
      const constraints = error.constraints
        ? Object.values(error.constraints).join(', ')
        : 'invalid value';
      return `${error.property}: ${constraints}`;
    })
    .join('; ');
}

/**
 * Validates database variables only (used by TypeORM CLI migrations).
 */
export function validateDatabaseEnv(
  config: Record<string, unknown>,
): DatabaseEnvVariables {
  const validatedConfig = plainToInstance(DatabaseEnvVariables, config, {
    enableImplicitConversion: false,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(
      `Environment validation failed: ${formatValidationErrors(errors)}`,
    );
  }

  return validatedConfig;
}

/**
 * Validates full server environment variables at NestJS boot time.
 */
export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(
      `Environment validation failed: ${formatValidationErrors(errors)}`,
    );
  }

  return validatedConfig;
}
