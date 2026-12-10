import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1733800000000 implements MigrationInterface {
  name = 'InitialSchema1733800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(
      `CREATE TYPE "public"."task_priority_enum" AS ENUM('LOW', 'MEDIUM', 'HIGH')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."task_status_enum" AS ENUM('PENDING', 'IN_PROGRESS', 'COMPLETED')`,
    );

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "full_name" character varying(120) NOT NULL,
        "email" character varying(255) NOT NULL,
        "password" character varying(255) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "uq_users_email" UNIQUE ("email"),
        CONSTRAINT "pk_users_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(80) NOT NULL,
        "color" character varying(20),
        "user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "uq_categories_user_name" UNIQUE ("user_id", "name"),
        CONSTRAINT "pk_categories_id" PRIMARY KEY ("id"),
        CONSTRAINT "fk_categories_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_categories_user_id" ON "categories" ("user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "tasks" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "title" character varying(200) NOT NULL,
        "description" text,
        "priority" "public"."task_priority_enum" NOT NULL DEFAULT 'MEDIUM',
        "status" "public"."task_status_enum" NOT NULL DEFAULT 'PENDING',
        "due_date" TIMESTAMPTZ,
        "completed_at" TIMESTAMPTZ,
        "user_id" uuid NOT NULL,
        "category_id" uuid,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "pk_tasks_id" PRIMARY KEY ("id"),
        CONSTRAINT "fk_tasks_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_tasks_category_id" FOREIGN KEY ("category_id")
          REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_tasks_user_id" ON "tasks" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_tasks_user_status" ON "tasks" ("user_id", "status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_tasks_user_priority" ON "tasks" ("user_id", "priority")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_tasks_user_due_date" ON "tasks" ("user_id", "due_date")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_tasks_category_id" ON "tasks" ("category_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_tasks_category_id"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tasks_user_due_date"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tasks_user_priority"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tasks_user_status"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tasks_user_id"`);
    await queryRunner.query(`DROP TABLE "tasks"`);

    await queryRunner.query(`DROP INDEX "public"."idx_categories_user_id"`);
    await queryRunner.query(`DROP TABLE "categories"`);

    await queryRunner.query(`DROP TABLE "users"`);

    await queryRunner.query(`DROP TYPE "public"."task_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."task_priority_enum"`);
  }
}
