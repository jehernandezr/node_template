import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DestructiveSqlDetector } from '../destructive-sql-detector.ts';
import { MigrationSafetyCheck } from '../migration-safety-check.ts';
import { MigrationSourceScanner } from '../migration-source-scanner.ts';
import { ReviewedTightenings } from '../reviewed-tightenings.ts';

const FIXTURES = join(__dirname, 'utils', 'fixtures', 'migrations');

function fixture(name: string): { path: string; text: string } {
  const path = join(FIXTURES, name);
  return { path, text: readFileSync(path, 'utf8') };
}

describe('MigrationSafetyCheck', () => {
  const check = new MigrationSafetyCheck(
    new MigrationSourceScanner(),
    new DestructiveSqlDetector(),
    new ReviewedTightenings(),
  );

  it('rejects a DROP COLUMN in a migration that is not a contraction', () => {
    const source = fixture('1799000000000-DropTaskNotes.ts');

    expect(check.check([source])).toEqual([
      `${source.path}: DropTaskNotes1799000000000 runs DROP COLUMN in up() without readonly phase = MigrationPhase.Contract`,
    ]);
  });

  it('rejects an index built CONCURRENTLY IF NOT EXISTS, in any phase, because it keeps the invalid index of a failed build', () => {
    const source = {
      path: 'm.ts',
      text: [
        'export class ContractOneDelivery {',
        '  readonly phase = MigrationPhase.Contract;',
        '  async up(q) {',
        '    await q.query(\'CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS "d_key" ON "d" ("a", "b")\');',
        '  }',
        '}',
      ].join('\n'),
    };

    expect(check.check([source])).toEqual([
      'm.ts: ContractOneDelivery builds an index CONCURRENTLY IF NOT EXISTS in up(), which keeps the invalid index of a failed build; drop it with DROP INDEX CONCURRENTLY IF EXISTS first',
    ]);
  });

  it('accepts an index built CONCURRENTLY after dropping any one left by a failed build', () => {
    expect(
      check.check([
        {
          path: 'm.ts',
          text: [
            'export class ContractOneDelivery {',
            '  readonly phase = MigrationPhase.Contract;',
            '  async up(q) {',
            '    await q.query(\'DROP INDEX CONCURRENTLY IF EXISTS "d_key"\');',
            '    await q.query(\'CREATE UNIQUE INDEX CONCURRENTLY "d_key" ON "d" ("a", "b")\');',
            '  }',
            '}',
          ].join('\n'),
        },
      ]),
    ).toEqual([]);
  });

  it('accepts the same DROP COLUMN in a MigrationPhase.Contract migration', () => {
    expect(
      check.check([fixture('1799000000001-ContractTaskNotes.ts')]),
    ).toEqual([]);
  });

  it('rejects a unique index on an existing table in a migration that is not a contraction', () => {
    const source = fixture('1799000000002-OnePendingRecovery.ts');

    expect(check.check([source])).toEqual([
      `${source.path}: OnePendingRecovery1799000000002 runs CREATE UNIQUE INDEX in up() without readonly phase = MigrationPhase.Contract`,
    ]);
  });

  it('accepts the same unique index in a MigrationPhase.Contract migration', () => {
    expect(
      check.check([fixture('1799000000003-ContractOnePendingRecovery.ts')]),
    ).toEqual([]);
  });

  it('accepts the unique index and the constraints of a table the same up() creates', () => {
    expect(
      check.check([
        {
          path: 'm.ts',
          text: [
            'export class CreateRecoveries {',
            '  async up(q) {',
            '    await q.query(\'CREATE TABLE "recoveries" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "status" text NOT NULL)\');',
            '    await q.query(\'CREATE UNIQUE INDEX "recoveries_user_key" ON "recoveries" ("user_id")\');',
            '    await q.query(\'ALTER TABLE "public"."recoveries" ADD CONSTRAINT "recoveries_status_check" CHECK ("status" IS NOT NULL)\');',
            '  }',
            '}',
          ].join('\n'),
        },
      ]),
    ).toEqual([]);
  });

  it('rejects a unique or check constraint added to an existing table, also through QueryRunner', () => {
    const violations = check.check([
      {
        path: 'm.ts',
        text: [
          'export class Tighten {',
          '  async up(q) {',
          '    await q.query(\'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_title_key" UNIQUE ("title")\');',
          '    await q.query(\'ALTER TABLE "tasks" ADD CHECK ("title" IS NOT NULL)\');',
          "    await q.createUniqueConstraint('tasks', unique);",
          '  }',
          '}',
        ].join('\n'),
      },
    ]);

    expect(violations).toEqual([
      'm.ts: Tighten runs ADD UNIQUE, ADD CHECK in up() without readonly phase = MigrationPhase.Contract',
    ]);
  });

  it('rejects a NOT NULL column without a default, a dropped default, a foreign key and a primary key on an existing table', () => {
    const violations = check.check([
      {
        path: 'm.ts',
        text: [
          'export class TightenTasks {',
          '  async up(q) {',
          '    await q.query(\'ALTER TABLE "tasks" ADD "rank" integer NOT NULL\');',
          '    await q.query(\'ALTER TABLE "tasks" ALTER COLUMN "title" DROP DEFAULT\');',
          '    await q.query(\'ALTER TABLE "tasks" ADD CONSTRAINT "tasks_owner_fk" FOREIGN KEY ("owner_id") REFERENCES "users"("id")\');',
          "    await q.createPrimaryKey('notes', ['id']);",
          '  }',
          '}',
        ].join('\n'),
      },
    ]);

    expect(violations).toEqual([
      'm.ts: TightenTasks runs ADD COLUMN NOT NULL, DROP DEFAULT, ADD FOREIGN KEY, ADD PRIMARY KEY in up() without readonly phase = MigrationPhase.Contract',
    ]);
  });

  it('accepts the dropped defaults of the reviewed payment attempts migration', () => {
    expect(
      check.check([
        {
          path: 'm.ts',
          text: [
            'export class ReservePaymentAttempts1796200500001 {',
            '  async up(q) {',
            '    await q.query(\'ALTER TABLE "payment_attempts" ADD "attempt" integer NOT NULL DEFAULT 1\');',
            '    await q.query(\'ALTER TABLE "payment_attempts" ALTER COLUMN "attempt" DROP DEFAULT\');',
            '  }',
            '}',
          ].join('\n'),
        },
      ]),
    ).toEqual([]);
  });

  it('lets a reviewed class tighten an existing table but not drop', () => {
    const violations = check.check([
      {
        path: 'm.ts',
        text: [
          'export class AllowSkippedDeliveries1796100300001 {',
          '  async up(q) {',
          '    await q.query(\'ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_status_check" CHECK ("status" IS NOT NULL)\');',
          '    await q.query(\'DROP TABLE "old_deliveries"\');',
          '  }',
          '}',
        ].join('\n'),
      },
    ]);

    expect(violations).toEqual([
      'm.ts: AllowSkippedDeliveries1796100300001 runs DROP TABLE in up() without readonly phase = MigrationPhase.Contract',
    ]);
  });

  it('names every destructive kind of one class once', () => {
    const violations = check.check([
      {
        path: 'm.ts',
        text: [
          'export class Wide {',
          '  async up(q) {',
          "    await q.query('DROP TABLE a');",
          "    await q.query('DROP TABLE b');",
          "    await q.query('ALTER TABLE c ALTER COLUMN d SET NOT NULL');",
          '  }',
          '}',
        ].join('\n'),
      },
    ]);

    expect(violations).toEqual([
      'm.ts: Wide runs DROP TABLE, SET NOT NULL in up() without readonly phase = MigrationPhase.Contract',
    ]);
  });

  it('rejects a destructive QueryRunner call and SQL that up reaches through the file', () => {
    const violations = check.check([
      {
        path: 'm.ts',
        text: [
          "const DROP = 'DROP FUNCTION old_fn()';",
          'export class Indirect {',
          '  async up(q) {',
          "    await q.dropColumn('tasks', 'notes');",
          '    await q.query(DROP);',
          '    await this.rename(q);',
          '  }',
          '  private async rename(q) {',
          "    await q.renameTable('tasks', 'todos');",
          '  }',
          '}',
        ].join('\n'),
      },
    ]);

    expect(violations).toEqual([
      'm.ts: Indirect runs DROP FUNCTION, DROP COLUMN, RENAME in up() without readonly phase = MigrationPhase.Contract',
    ]);
  });

  it('accepts an expansion whose down drops through a local named like one of up', () => {
    expect(
      check.check([
        {
          path: 'm.ts',
          text: [
            'export class AddNotes1 {',
            '  async up(q) {',
            "    const sql = 'ALTER TABLE tasks ADD COLUMN notes text';",
            '    await q.query(sql);',
            '  }',
            '  async down(q) {',
            "    const sql = 'ALTER TABLE tasks DROP COLUMN notes';",
            '    await q.query(sql);',
            '  }',
            '}',
          ].join('\n'),
        },
      ]),
    ).toEqual([]);
  });

  it('accepts an expansion whose let ends as safe SQL and whose down builds a drop in its own let', () => {
    expect(
      check.check([
        {
          path: 'm.ts',
          text: [
            'export class AddNotes2 {',
            '  async up(q) {',
            "    let sql = 'ALTER TABLE tasks ';",
            "    sql += 'ADD COLUMN notes text';",
            '    await q.query(sql);',
            '  }',
            '  async down(q) {',
            "    let sql = 'ALTER TABLE tasks ';",
            "    sql += 'DROP COLUMN notes';",
            '    await q.query(sql);',
            '  }',
            '}',
          ].join('\n'),
        },
      ]),
    ).toEqual([]);
  });

  it.each([
    [
      "await q.query('ALTER TABLE tasks ' + 'DROP COLUMN notes');",
      'DROP COLUMN',
    ],
    ["await q['dropColumn']('tasks', 'notes');", 'DROP COLUMN'],
    [
      "let sql = 'ALTER TABLE tasks '; sql += 'DROP COLUMN notes'; await q.query(sql);",
      'DROP COLUMN',
    ],
    [
      "let sql; sql = 'ALTER TABLE tasks DROP COLUMN notes'; await q.query(sql);",
      'DROP COLUMN',
    ],
    [
      "let sql = 'ALTER TABLE tasks '; sql += 'DROP COLUMN notes'; await q.query(sql); sql = 'SELECT 1';",
      'DROP COLUMN',
    ],
    [
      "let sql = 'ALTER TABLE tasks '; sql = sql + 'DROP COLUMN notes'; await q.query(sql);",
      'DROP COLUMN',
    ],
    [
      "await q.query(['ALTER TABLE tasks', 'DROP COLUMN notes'].join(' '));",
      'DROP COLUMN',
    ],
    [
      "const parts = ['ALTER TABLE tasks', 'DROP COLUMN notes']; await q.query(parts.join(' '));",
      'DROP COLUMN',
    ],
    [
      "await q.query('ALTER TABLE tasks '.concat('DROP COLUMN notes'));",
      'DROP COLUMN',
    ],
    ["const M = 'dropColumn'; await q[M]('tasks', 'notes');", 'DROP COLUMN'],
    [
      "const M = 'drop' + 'Column'; await q[M]('tasks', 'notes');",
      'DROP COLUMN',
    ],
  ])('rejects %s in an expansion', (statement, kind) => {
    expect(
      check.check([
        {
          path: 'm.ts',
          text: [
            'export class Hidden {',
            '  async up(q) {',
            `    ${statement}`,
            '  }',
            '}',
          ].join('\n'),
        },
      ]),
    ).toEqual([
      `m.ts: Hidden runs ${kind} in up() without readonly phase = MigrationPhase.Contract`,
    ]);
  });
});
