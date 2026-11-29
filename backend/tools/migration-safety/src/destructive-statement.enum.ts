/** SQL statements that break the code still running during a deploy, so only a contraction may run them. */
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
}
