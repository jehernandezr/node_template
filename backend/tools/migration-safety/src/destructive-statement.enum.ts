/**
 * SQL statements that break the code still running during a deploy, so only a contraction may run them: drops,
 * renames, type changes, and the tightenings (a unique index, a unique or check constraint, or `SET NOT NULL` on a
 * table that already exists) that reject rows the previous release still writes.
 */
export enum DestructiveStatement {
  DropTable = 'DROP TABLE',
  DropColumn = 'DROP COLUMN',
  DropSchema = 'DROP SCHEMA',
  DropType = 'DROP TYPE',
  DropView = 'DROP VIEW',
  DropFunction = 'DROP FUNCTION',
  DropSequence = 'DROP SEQUENCE',
  Truncate = 'TRUNCATE',
  Rename = 'RENAME',
  ChangeColumnType = 'ALTER COLUMN TYPE',
  SetNotNull = 'SET NOT NULL',
  AddUniqueIndex = 'CREATE UNIQUE INDEX',
  AddUniqueConstraint = 'ADD UNIQUE',
  AddCheckConstraint = 'ADD CHECK',
}
