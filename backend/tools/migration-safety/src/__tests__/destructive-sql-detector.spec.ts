import { DestructiveQueryRunnerMethod } from '../destructive-query-runner-method.enum.ts';
import { DestructiveSqlDetector } from '../destructive-sql-detector.ts';
import { DestructiveStatement } from '../destructive-statement.enum.ts';

describe('DestructiveSqlDetector', () => {
  const detector = new DestructiveSqlDetector();

  it.each([
    ['DROP TABLE "tasks"', DestructiveStatement.DropTable],
    [
      'ALTER TABLE "tasks" DROP COLUMN "notes"',
      DestructiveStatement.DropColumn,
    ],
    ['ALTER TABLE tasks DROP notes', DestructiveStatement.DropColumn],
    ['DROP SCHEMA IF EXISTS "saga"', DestructiveStatement.DropSchema],
    ['DROP TYPE "task_status"', DestructiveStatement.DropType],
    ['DROP MATERIALIZED VIEW "totals"', DestructiveStatement.DropView],
    ['DROP FUNCTION old_fn()', DestructiveStatement.DropFunction],
    [
      'DROP FUNCTION IF EXISTS platform_audit_row()',
      DestructiveStatement.DropFunction,
    ],
    ['DROP PROCEDURE "archive"()', DestructiveStatement.DropFunction],
    ['DROP SEQUENCE "tasks_seq"', DestructiveStatement.DropSequence],
    ['ALTER FUNCTION old_fn() RENAME TO new_fn', DestructiveStatement.Rename],
    ['TRUNCATE "tasks"', DestructiveStatement.Truncate],
    [
      'ALTER TABLE "tasks" RENAME COLUMN "name" TO "title"',
      DestructiveStatement.Rename,
    ],
    ['ALTER TABLE "tasks" RENAME TO "todos"', DestructiveStatement.Rename],
    [
      'ALTER TABLE "tasks" ALTER COLUMN "title" TYPE text',
      DestructiveStatement.ChangeColumnType,
    ],
    [
      'alter table tasks alter column title set data type text',
      DestructiveStatement.ChangeColumnType,
    ],
    [
      'ALTER TABLE "tasks" ALTER COLUMN "title" SET NOT NULL',
      DestructiveStatement.SetNotNull,
    ],
    [
      'CREATE UNIQUE INDEX "tasks_title_key" ON "tasks" ("title")',
      DestructiveStatement.AddUniqueIndex,
    ],
    [
      'create unique index concurrently if not exists tasks_title_key on only public.tasks (title)',
      DestructiveStatement.AddUniqueIndex,
    ],
    [
      'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_title_key" UNIQUE ("title")',
      DestructiveStatement.AddUniqueConstraint,
    ],
    [
      'ALTER TABLE IF EXISTS ONLY tasks ADD UNIQUE (title)',
      DestructiveStatement.AddUniqueConstraint,
    ],
    [
      'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_title_check" CHECK ("title" IS NOT NULL) NOT VALID',
      DestructiveStatement.AddCheckConstraint,
    ],
    [
      'ALTER TABLE "tasks" ADD "notes" text, ADD CHECK ("notes" IS NOT NULL)',
      DestructiveStatement.AddCheckConstraint,
    ],
    [
      'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_owner_fk" FOREIGN KEY ("owner_id") REFERENCES "users"("id")',
      DestructiveStatement.AddForeignKey,
    ],
    [
      'alter table only tasks add foreign key (owner_id) references users (id) not valid',
      DestructiveStatement.AddForeignKey,
    ],
    [
      'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")',
      DestructiveStatement.AddPrimaryKey,
    ],
    [
      'ALTER TABLE "tasks" ADD "x" integer PRIMARY KEY',
      DestructiveStatement.AddPrimaryKey,
    ],
    [
      'alter table tasks add column x uuid constraint tasks_pkey primary key',
      DestructiveStatement.AddPrimaryKey,
    ],
    [
      'ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap" EXCLUDE USING gist ("room" WITH =, "during" WITH &&)',
      DestructiveStatement.AddExclusionConstraint,
    ],
    [
      'alter table bookings add exclude using gist (room with =)',
      DestructiveStatement.AddExclusionConstraint,
    ],
    [
      'ALTER TABLE "tasks" ADD "rank" integer NOT NULL',
      DestructiveStatement.AddNotNullColumn,
    ],
    [
      'alter table tasks add column if not exists rank numeric(10, 2) not null',
      DestructiveStatement.AddNotNullColumn,
    ],
    [
      'ALTER TABLE "tasks" ADD "notes" text, ADD "rank" integer NOT NULL',
      DestructiveStatement.AddNotNullColumn,
    ],
    [
      'ALTER TABLE "tasks" ALTER COLUMN "notes" DROP DEFAULT',
      DestructiveStatement.DropDefault,
    ],
    [
      'ALTER TABLE "payment_attempts" ADD "attempt" integer NOT NULL DEFAULT 1, ALTER COLUMN "attempt" DROP DEFAULT',
      DestructiveStatement.DropDefault,
    ],
  ])('finds %s', (sql, statement) => {
    expect(detector.find(sql)).toEqual([statement]);
  });

  it.each([
    'CREATE TABLE "tasks" ("id" uuid NOT NULL, CONSTRAINT "tasks_pkey" PRIMARY KEY ("id"))',
    'ALTER TABLE "tasks" ADD "notes" text',
    'ALTER TABLE "tasks" DROP CONSTRAINT "tasks_status_check"',
    'ALTER TABLE "tasks" ALTER COLUMN "notes" DROP NOT NULL',
    'ALTER TABLE "tasks" ADD "rank" integer NOT NULL DEFAULT 0',
    'ALTER TABLE "tasks" ADD "total" integer GENERATED ALWAYS AS ("rank" * 2) STORED NOT NULL',
    'ALTER TABLE "tasks" ADD "owner_id" uuid REFERENCES "users"("id")',
    'ALTER TABLE "tasks" ALTER COLUMN "notes" SET DEFAULT \'\'',
    'DROP INDEX "public"."tasks_title_idx"',
    'DROP TRIGGER IF EXISTS "tasks_audit" ON "tasks"',
    'DROP POLICY IF EXISTS "tasks_tenant_isolation" ON "tasks"',
    'CREATE OR REPLACE FUNCTION platform_audit_row() RETURNS trigger AS $$ BEGIN RETURN NEW; END $$ LANGUAGE plpgsql',
    'CREATE INDEX CONCURRENTLY "tasks_title_idx" ON "tasks" ("title")',
    'ALTER TABLE "tasks" ADD "rank" integer CHECK ("rank" > 0)',
    'CREATE POLICY "tasks_tenant_isolation" ON "tasks" USING (true) WITH CHECK (true)',
  ])('lets an expansion run %s', (sql) => {
    expect(detector.find(sql)).toEqual([]);
  });

  it.each([
    'CREATE UNIQUE INDEX "tasks_title_key" ON "tasks" ("title")',
    'CREATE UNIQUE INDEX "tasks_title_key" ON "public"."tasks" ("title")',
    'ALTER TABLE public.TASKS ADD CONSTRAINT "tasks_title_key" UNIQUE ("title")',
    'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_title_check" CHECK ("title" IS NOT NULL)',
    'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_owner_fk" FOREIGN KEY ("owner_id") REFERENCES "users"("id")',
    'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")',
    'ALTER TABLE "tasks" ADD "x" integer PRIMARY KEY',
    'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_no_overlap" EXCLUDE USING gist ("rank" WITH =)',
    'ALTER TABLE "tasks" ADD "rank" integer NOT NULL',
    'ALTER TABLE "tasks" ALTER COLUMN "rank" DROP DEFAULT',
  ])('lets a migration tighten a table it creates: %s', (sql) => {
    expect(detector.find(sql, new Set(['tasks']))).toEqual([]);
  });

  it('still finds the tightening of another table than the one created', () => {
    expect(
      detector.find(
        'CREATE UNIQUE INDEX "a_key" ON "tasks" ("a"); CREATE UNIQUE INDEX "b_key" ON "notes" ("b")',
        new Set(['tasks']),
      ),
    ).toEqual([DestructiveStatement.AddUniqueIndex]);
  });

  it('names the tables a text creates without quotes or the public schema', () => {
    expect(
      detector.createdTables(
        'CREATE TABLE "tasks" ("id" uuid); CREATE UNLOGGED TABLE IF NOT EXISTS public.Notes (id uuid); CREATE TABLE "saga"."instances" ("id" uuid)',
      ),
    ).toEqual(['tasks', 'notes', 'saga.instances']);
  });

  it.each([
    DestructiveStatement.AddUniqueIndex,
    DestructiveStatement.AddUniqueConstraint,
    DestructiveStatement.AddCheckConstraint,
    DestructiveStatement.AddForeignKey,
    DestructiveStatement.AddPrimaryKey,
    DestructiveStatement.AddExclusionConstraint,
    DestructiveStatement.AddNotNullColumn,
    DestructiveStatement.DropDefault,
  ])('counts %s as a tightening', (statement) => {
    expect(detector.tightens(statement)).toBe(true);
  });

  it.each([DestructiveStatement.DropTable, DestructiveStatement.SetNotNull])(
    'does not count %s as a tightening',
    (statement) => {
      expect(detector.tightens(statement)).toBe(false);
    },
  );

  it('names each kind once, in declaration order', () => {
    expect(
      detector.find(
        'ALTER TABLE "a" ALTER COLUMN "b" SET NOT NULL; DROP TABLE "c"; DROP TABLE "d"',
      ),
    ).toEqual([
      DestructiveStatement.DropTable,
      DestructiveStatement.SetNotNull,
    ]);
  });

  it.each([
    [DestructiveQueryRunnerMethod.DropTable, DestructiveStatement.DropTable],
    [DestructiveQueryRunnerMethod.DropColumn, DestructiveStatement.DropColumn],
    [DestructiveQueryRunnerMethod.DropColumns, DestructiveStatement.DropColumn],
    [DestructiveQueryRunnerMethod.DropSchema, DestructiveStatement.DropSchema],
    [DestructiveQueryRunnerMethod.DropView, DestructiveStatement.DropView],
    [DestructiveQueryRunnerMethod.ClearTable, DestructiveStatement.Truncate],
    [DestructiveQueryRunnerMethod.RenameTable, DestructiveStatement.Rename],
    [DestructiveQueryRunnerMethod.RenameColumn, DestructiveStatement.Rename],
    [
      DestructiveQueryRunnerMethod.ChangeColumn,
      DestructiveStatement.ChangeColumnType,
    ],
    [
      DestructiveQueryRunnerMethod.ChangeColumns,
      DestructiveStatement.ChangeColumnType,
    ],
    [
      DestructiveQueryRunnerMethod.CreateUniqueConstraint,
      DestructiveStatement.AddUniqueConstraint,
    ],
    [
      DestructiveQueryRunnerMethod.CreateUniqueConstraints,
      DestructiveStatement.AddUniqueConstraint,
    ],
    [
      DestructiveQueryRunnerMethod.CreateCheckConstraint,
      DestructiveStatement.AddCheckConstraint,
    ],
    [
      DestructiveQueryRunnerMethod.CreateCheckConstraints,
      DestructiveStatement.AddCheckConstraint,
    ],
    [
      DestructiveQueryRunnerMethod.CreateForeignKey,
      DestructiveStatement.AddForeignKey,
    ],
    [
      DestructiveQueryRunnerMethod.CreateForeignKeys,
      DestructiveStatement.AddForeignKey,
    ],
    [
      DestructiveQueryRunnerMethod.CreatePrimaryKey,
      DestructiveStatement.AddPrimaryKey,
    ],
    [
      DestructiveQueryRunnerMethod.CreateExclusionConstraint,
      DestructiveStatement.AddExclusionConstraint,
    ],
    [
      DestructiveQueryRunnerMethod.CreateExclusionConstraints,
      DestructiveStatement.AddExclusionConstraint,
    ],
  ])('finds the QueryRunner call %s', (method, statement) => {
    expect(detector.findCall(method)).toEqual([statement]);
  });

  it.each(['query', 'addColumn', 'createIndex', 'dropIndex', 'dropForeignKey'])(
    'lets an expansion call %s',
    (method) => {
      expect(detector.findCall(method)).toEqual([]);
    },
  );
});
