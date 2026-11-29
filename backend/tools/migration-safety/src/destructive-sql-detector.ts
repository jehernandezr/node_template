import { DestructiveStatement } from './destructive-statement.enum.js';

/** Finds the destructive statements in an SQL text: drops, renames, column type changes, `SET NOT NULL` and truncates. */
export class DestructiveSqlDetector {
  private static readonly PATTERNS: ReadonlyMap<DestructiveStatement, RegExp> =
    new Map([
      [DestructiveStatement.DropTable, /\bDROP\s+TABLE\b/i],
      [
        DestructiveStatement.DropColumn,
        /\bALTER\s+TABLE\b[^;]*?\bDROP\s+(?:COLUMN\b|(?!CONSTRAINT\b|DEFAULT\b|NOT\s+NULL\b|IDENTITY\b|EXPRESSION\b)["\w])/i,
      ],
      [DestructiveStatement.DropSchema, /\bDROP\s+SCHEMA\b/i],
      [DestructiveStatement.DropType, /\bDROP\s+TYPE\b/i],
      [DestructiveStatement.DropView, /\bDROP\s+(?:MATERIALIZED\s+)?VIEW\b/i],
      [DestructiveStatement.Truncate, /\bTRUNCATE\b/i],
      [
        DestructiveStatement.Rename,
        /\bALTER\s+(?:TABLE|TYPE|VIEW|MATERIALIZED\s+VIEW|SCHEMA|INDEX|SEQUENCE)\b[^;]*?\bRENAME\b/i,
      ],
      [
        DestructiveStatement.ChangeColumnType,
        /\bALTER\s+COLUMN\s+(?:"[^"]+"|\w+)\s+(?:SET\s+DATA\s+)?TYPE\b/i,
      ],
      [DestructiveStatement.SetNotNull, /\bSET\s+NOT\s+NULL\b/i],
    ]);

  /**
   * The destructive statements an SQL text contains.
   * @param sql SQL text, one statement or several.
   * @returns Each kind found, once, in declaration order.
   */
  find(sql: string): DestructiveStatement[] {
    return [...DestructiveSqlDetector.PATTERNS]
      .filter(([, pattern]) => pattern.test(sql))
      .map(([statement]) => statement);
  }
}
