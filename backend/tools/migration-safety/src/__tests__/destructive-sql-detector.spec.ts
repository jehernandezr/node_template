import { DestructiveSqlDetector } from '../destructive-sql-detector.js';
import { DestructiveStatement } from '../destructive-statement.enum.js';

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
  ])('finds %s', (sql, statement) => {
    expect(detector.find(sql)).toEqual([statement]);
  });

  it.each([
    'CREATE TABLE "tasks" ("id" uuid NOT NULL, CONSTRAINT "tasks_pkey" PRIMARY KEY ("id"))',
    'ALTER TABLE "tasks" ADD "notes" text',
    'ALTER TABLE "tasks" DROP CONSTRAINT "tasks_status_check"',
    'ALTER TABLE "tasks" ALTER COLUMN "notes" DROP DEFAULT',
    'ALTER TABLE "tasks" ALTER COLUMN "notes" DROP NOT NULL',
    'DROP INDEX "public"."tasks_title_idx"',
    'DROP TRIGGER IF EXISTS "tasks_audit" ON "tasks"',
    'CREATE INDEX CONCURRENTLY "tasks_title_idx" ON "tasks" ("title")',
  ])('lets an expansion run %s', (sql) => {
    expect(detector.find(sql)).toEqual([]);
  });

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
});
