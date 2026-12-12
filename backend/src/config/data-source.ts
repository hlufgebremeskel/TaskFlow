import 'dotenv/config';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { buildPostgresBaseOptions } from './database.config';
import { validateDatabaseEnv } from './env.validation';
import { User } from '../users/entities/user.entity';
import { Category } from '../categories/entities/category.entity';
import { Task } from '../tasks/entities/task.entity';
import { RefreshToken } from '../auth/entities/refresh-token.entity';

const env = validateDatabaseEnv(process.env);

const isTsRuntime = __filename.endsWith('.ts');
const migrationGlob = path.join(
  __dirname,
  '..',
  'database',
  'migrations',
  isTsRuntime ? '*.ts' : '*.js',
);

const AppDataSource = new DataSource({
  ...buildPostgresBaseOptions(
    {
      host: env.DB_HOST,
      port: env.DB_PORT,
      username: env.DB_USERNAME,
      password: env.DB_PASSWORD,
      name: env.DB_NAME,
      ssl: env.DB_SSL,
    },
    env.NODE_ENV,
  ),
  entities: [User, Category, Task, RefreshToken],
  migrations: [migrationGlob],
  migrationsTableName: 'typeorm_migrations',
});

export default AppDataSource;
