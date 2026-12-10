import { registerAs } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';

export type PostgresBaseOptions = Omit<
  Extract<DataSourceOptions, { type: 'postgres' }>,
  'entities' | 'migrations'
> &
  Partial<TypeOrmModuleOptions>;

export interface DatabaseConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  name: string;
  ssl: boolean;
}

export default registerAs('database', (): DatabaseConfig => ({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || '',
  name: process.env.DB_NAME || 'taskflow',
  ssl: (process.env.DB_SSL || 'false').toLowerCase() === 'true',
}));

/**
 * Builds shared PostgreSQL TypeORM options for both NestJS runtime and CLI migrations.
 * synchronize is permanently disabled so schema changes are strictly driven by migrations.
 */
export function buildPostgresBaseOptions(
  dbConfig: DatabaseConfig,
  nodeEnv = process.env.NODE_ENV || 'development',
): PostgresBaseOptions {
  return {
    type: 'postgres',
    host: dbConfig.host,
    port: dbConfig.port,
    username: dbConfig.username,
    password: dbConfig.password,
    database: dbConfig.name,
    ssl: dbConfig.ssl ? { rejectUnauthorized: false } : false,
    synchronize: false,
    migrationsRun: false,
    logging: nodeEnv === 'development' ? ['error', 'warn'] : ['error'],
  };
}
