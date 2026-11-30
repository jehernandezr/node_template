import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DestructiveSqlDetector } from '../destructive-sql-detector.js';
import { MigrationSafetyCheck } from '../migration-safety-check.js';
import { MigrationSourceScanner } from '../migration-source-scanner.js';

const FIXTURES = join(__dirname, 'utils', 'fixtures', 'migrations');

function fixture(name: string): { path: string; text: string } {
  const path = join(FIXTURES, name);
  return { path, text: readFileSync(path, 'utf8') };
}

describe('MigrationSafetyCheck', () => {
  const check = new MigrationSafetyCheck(
    new MigrationSourceScanner(),
    new DestructiveSqlDetector(),
  );

  it('rejects a DROP COLUMN in a migration that is not a contraction', () => {
    const source = fixture('1799000000000-DropTaskNotes.ts');

    expect(check.check([source])).toEqual([
      `${source.path}: DropTaskNotes1799000000000 runs DROP COLUMN in up() without readonly phase = MigrationPhase.Contract`,
    ]);
  });

  it('accepts the same DROP COLUMN in a MigrationPhase.Contract migration', () => {
    expect(
      check.check([fixture('1799000000001-ContractTaskNotes.ts')]),
    ).toEqual([]);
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
