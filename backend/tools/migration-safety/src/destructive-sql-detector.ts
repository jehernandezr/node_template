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

/** TypeORM `QueryRunner` methods that run a destructive or tightening statement without SQL text in the migration. */
export enum DestructiveQueryRunnerMethod {
  DropTable = 'dropTable',
  DropColumn = 'dropColumn',
  DropColumns = 'dropColumns',
  DropSchema = 'dropSchema',
  DropView = 'dropView',
  ClearTable = 'clearTable',
  RenameTable = 'renameTable',
  RenameColumn = 'renameColumn',
  ChangeColumn = 'changeColumn',
  ChangeColumns = 'changeColumns',
  CreateUniqueConstraint = 'createUniqueConstraint',
  CreateUniqueConstraints = 'createUniqueConstraints',
  CreateCheckConstraint = 'createCheckConstraint',
  CreateCheckConstraints = 'createCheckConstraints',
  CreateForeignKey = 'createForeignKey',
  CreateForeignKeys = 'createForeignKeys',
  CreatePrimaryKey = 'createPrimaryKey',
  CreateExclusionConstraint = 'createExclusionConstraint',
  CreateExclusionConstraints = 'createExclusionConstraints',
}

/**
 * Finds the destructive statements in an SQL text (drops of tables, columns, schemas, types, views, functions,
 * procedures and sequences, renames, column type changes, `SET NOT NULL` and truncates) and in the `QueryRunner`
 * methods that run them. It also finds the tightenings of a table that already exists, which reject rows the previous
 * release still writes: a unique index; a unique, check, exclusion, foreign or primary key added with `ALTER TABLE`,
 * also a primary key declared on an added column; a column added `NOT NULL` without a default; and a dropped default, which the detector cannot tell from the nullability of the
 * column, so it counts every one. A table the same migration creates has no previous writer, so its tightenings are
 * left out. `DROP TRIGGER` and `DROP POLICY` are left out: a policy has no `CREATE OR REPLACE`, and the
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

  private static readonly TABLE = String.raw`((?:"[^"]+"|\w+)(?:\s*\.\s*(?:"[^"]+"|\w+))?)`;

  private static readonly ALTERED_TABLE = String.raw`\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?${DestructiveSqlDetector.TABLE}[^;]*?\bADD\s+(?:CONSTRAINT\s+(?:"[^"]+"|\w+)\s+)?`;

  private static readonly TIGHTENINGS: ReadonlyMap<
    DestructiveStatement,
    RegExp
  > = new Map([
    [
      DestructiveStatement.AddUniqueIndex,
      new RegExp(
        String.raw`\bCREATE\s+UNIQUE\s+INDEX\b[^;]*?\bON\s+(?:ONLY\s+)?${DestructiveSqlDetector.TABLE}`,
        'gi',
      ),
    ],
    [
      DestructiveStatement.AddUniqueConstraint,
      new RegExp(`${DestructiveSqlDetector.ALTERED_TABLE}UNIQUE\\b`, 'gi'),
    ],
    [
      DestructiveStatement.AddCheckConstraint,
      new RegExp(`${DestructiveSqlDetector.ALTERED_TABLE}CHECK\\b`, 'gi'),
    ],
    [
      DestructiveStatement.AddForeignKey,
      new RegExp(
        `${DestructiveSqlDetector.ALTERED_TABLE}FOREIGN\\s+KEY\\b`,
        'gi',
      ),
    ],
    [
      DestructiveStatement.AddPrimaryKey,
      new RegExp(
        `${DestructiveSqlDetector.ALTERED_TABLE}PRIMARY\\s+KEY\\b`,
        'gi',
      ),
    ],
    [
      DestructiveStatement.AddExclusionConstraint,
      new RegExp(`${DestructiveSqlDetector.ALTERED_TABLE}EXCLUDE\\b`, 'gi'),
    ],
    [
      DestructiveStatement.DropDefault,
      new RegExp(
        String.raw`\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?${DestructiveSqlDetector.TABLE}[^;]*?\bALTER\s+(?:COLUMN\s+)?(?:"[^"]+"|\w+)\s+DROP\s+DEFAULT\b`,
        'gi',
      ),
    ],
  ]);

  private static readonly ALTER_STATEMENT = new RegExp(
    String.raw`\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?${DestructiveSqlDetector.TABLE}([^;]*)`,
    'gi',
  );

  private static readonly ADDED_COLUMN =
    /\bADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?(?!CONSTRAINT\b|UNIQUE\b|CHECK\b|PRIMARY\b|FOREIGN\b|EXCLUDE\b)(?:"[^"]+"|\w+)\s+((?:[^,;()]|\([^()]*\))*)/gi;

  private static readonly CREATED_TABLE = new RegExp(
    String.raw`\bCREATE\s+(?:(?:GLOBAL\s+|LOCAL\s+)?(?:TEMP|TEMPORARY|UNLOGGED)\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?${DestructiveSqlDetector.TABLE}`,
    'gi',
  );

  private static readonly DEFAULT_SCHEMA = 'public.';

  private static readonly REUSED_CONCURRENT_INDEX =
    /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+CONCURRENTLY\s+IF\s+NOT\s+EXISTS\b/i;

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
    ]);

  /**
   * Whether an SQL text builds an index `CONCURRENTLY IF NOT EXISTS`: a concurrent build that failed leaves an invalid
   * index with that name, which the statement then skips, so the migration succeeds without the index working.
   * @param sql SQL text.
   * @returns `true` when the text builds such an index.
   */
  reusesConcurrentIndex(sql: string): boolean {
    return DestructiveSqlDetector.REUSED_CONCURRENT_INDEX.test(sql);
  }

  /**
   * The destructive statements an SQL text contains, with the tightenings of tables it does not create.
   * @param sql SQL text, one statement or several.
   * @param created Tables the same migration creates, as `createdTables` names them; their tightenings are left out.
   * @returns Each kind found, once, in declaration order.
   */
  find(
    sql: string,
    created: ReadonlySet<string> = new Set(),
  ): DestructiveStatement[] {
    const destructive = [...DestructiveSqlDetector.PATTERNS]
      .filter(([, pattern]) => pattern.test(sql))
      .map(([statement]) => statement);
    const columns = this.addedColumnTightenings(sql, created);
    const tightenings = [...DestructiveSqlDetector.TIGHTENINGS]
      .filter(
        ([statement, pattern]) =>
          columns.has(statement) ||
          [...sql.matchAll(pattern)].some(
            (match) => !created.has(this.tableName(match[1] ?? '')),
          ),
      )
      .map(([statement]) => statement);
    const notNull = columns.has(DestructiveStatement.AddNotNullColumn)
      ? [DestructiveStatement.AddNotNullColumn]
      : [];
    return [...destructive, ...tightenings, ...notNull];
  }

  /**
   * Whether a statement tightens an existing table instead of dropping or changing it.
   * @param statement Statement kind.
   * @returns `true` for a unique index, a unique, check, exclusion, foreign or primary key, a `NOT NULL` column without a default
   *   and a dropped default.
   */
  tightens(statement: DestructiveStatement): boolean {
    return (
      DestructiveSqlDetector.TIGHTENINGS.has(statement) ||
      statement === DestructiveStatement.AddNotNullColumn
    );
  }

  /**
   * The tables an SQL text creates.
   * @param sql SQL text, one statement or several.
   * @returns Each table name without quotes, in lower case unless quoted, and without the `public` schema.
   */
  createdTables(sql: string): string[] {
    return [...sql.matchAll(DestructiveSqlDetector.CREATED_TABLE)].map(
      (match) => this.tableName(match[1] ?? ''),
    );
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

  private addedColumnTightenings(
    sql: string,
    created: ReadonlySet<string>,
  ): ReadonlySet<DestructiveStatement> {
    const definitions = [
      ...sql.matchAll(DestructiveSqlDetector.ALTER_STATEMENT),
    ]
      .filter((statement) => !created.has(this.tableName(statement[1] ?? '')))
      .flatMap((statement) => [
        ...(statement[2] ?? '').matchAll(DestructiveSqlDetector.ADDED_COLUMN),
      ])
      .map((column) => column[1] ?? '');
    const found = new Set<DestructiveStatement>();
    for (const definition of definitions) {
      if (/\bPRIMARY\s+KEY\b/i.test(definition)) {
        found.add(DestructiveStatement.AddPrimaryKey);
      } else if (
        /\bNOT\s+NULL\b/i.test(definition) &&
        !/\b(?:DEFAULT|GENERATED)\b/i.test(definition)
      ) {
        found.add(DestructiveStatement.AddNotNullColumn);
      }
    }
    return found;
  }

  private tableName(identifier: string): string {
    const name = identifier
      .split('.')
      .map((part) => part.trim())
      .map((part) =>
        part.startsWith('"') ? part.slice(1, -1) : part.toLowerCase(),
      )
      .join('.');
    return name.startsWith(DestructiveSqlDetector.DEFAULT_SCHEMA)
      ? name.slice(DestructiveSqlDetector.DEFAULT_SCHEMA.length)
      : name;
  }
}
