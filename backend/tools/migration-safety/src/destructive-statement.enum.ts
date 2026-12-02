/**
 * SQL statements that break the code still running during a deploy, so only a contraction may run them: drops,
 * renames, type changes, `SET NOT NULL`, and the tightenings of a table that already exists (a unique index, a unique,
 * check, exclusion, foreign or primary key, a `NOT NULL` column without a default, or a dropped default) that reject rows the
 * previous release still writes.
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
  AddForeignKey = 'ADD FOREIGN KEY',
  AddPrimaryKey = 'ADD PRIMARY KEY',
  AddExclusionConstraint = 'ADD EXCLUDE',
  AddNotNullColumn = 'ADD COLUMN NOT NULL',
  DropDefault = 'DROP DEFAULT',
}
