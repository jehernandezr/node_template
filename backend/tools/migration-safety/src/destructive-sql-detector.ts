import { DestructiveQueryRunnerMethod } from './destructive-query-runner-method.enum.js';
import { DestructiveStatement } from './destructive-statement.enum.js';

/**
 * Finds the destructive statements in an SQL text (drops of tables, columns, schemas, types, views, functions,
 * procedures and sequences, renames, column type changes, `SET NOT NULL` and truncates) and in the `QueryRunner`
 * methods that run them. `DROP TRIGGER` and `DROP POLICY` are left out: a policy has no `CREATE OR REPLACE`, and the
 * migrations recreate an audit trigger or a tenant policy by dropping it and creating it again in the same
 * transaction, so the running code never sees it missing. A function is replaced in place with `CREATE OR REPLACE`,
 * so its drop is a removal.
 */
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
      [
        DestructiveStatement.DropFunction,
        /\bDROP\s+(?:FUNCTION|PROCEDURE|ROUTINE)\b/i,
      ],
      [DestructiveStatement.DropSequence, /\bDROP\s+SEQUENCE\b/i],
      [DestructiveStatement.Truncate, /\bTRUNCATE\b/i],
      [
        DestructiveStatement.Rename,
        /\bALTER\s+(?:TABLE|TYPE|VIEW|MATERIALIZED\s+VIEW|SCHEMA|INDEX|SEQUENCE|FUNCTION|PROCEDURE|ROUTINE)\b[^;]*?\bRENAME\b/i,
      ],
      [
        DestructiveStatement.ChangeColumnType,
        /\bALTER\s+COLUMN\s+(?:"[^"]+"|\w+)\s+(?:SET\s+DATA\s+)?TYPE\b/i,
      ],
      [DestructiveStatement.SetNotNull, /\bSET\s+NOT\s+NULL\b/i],
    ]);

  private static readonly METHODS: ReadonlyMap<string, DestructiveStatement> =
    new Map([
      [DestructiveQueryRunnerMethod.DropTable, DestructiveStatement.DropTable],
      [
        DestructiveQueryRunnerMethod.DropColumn,
        DestructiveStatement.DropColumn,
      ],
      [
        DestructiveQueryRunnerMethod.DropColumns,
        DestructiveStatement.DropColumn,
      ],
      [
        DestructiveQueryRunnerMethod.DropSchema,
        DestructiveStatement.DropSchema,
      ],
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

  /**
   * The destructive statement a `QueryRunner` method runs.
   * @param method Name of the called method.
   * @returns The statement it runs, or none for a method that changes nothing the running code reads.
   */
  findCall(method: string): DestructiveStatement[] {
    const statement = DestructiveSqlDetector.METHODS.get(method);
    return statement === undefined ? [] : [statement];
  }
}
