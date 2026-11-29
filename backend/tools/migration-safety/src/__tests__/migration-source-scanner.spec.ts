import { MigrationPhase } from '@platform/persistence';
import { MigrationSourceScanner } from '../migration-source-scanner.js';

describe('MigrationSourceScanner', () => {
  const scanner = new MigrationSourceScanner();

  it('reads the phase and the literals of up, not those of down', () => {
    const [migration] = scanner.scan(
      'm.ts',
      [
        "import { MigrationPhase } from '@platform/persistence';",
        'export class Contract1 {',
        '  readonly phase = MigrationPhase.Contract;',
        '  async up(q) {',
        "    await q.query('DROP TABLE a');",
        '    await q.query(`ALTER TABLE "${table}" DROP COLUMN "${column}" CASCADE`);',
        '  }',
        '  async down(q) {',
        "    await q.query('CREATE TABLE a ()');",
        '  }',
        '}',
      ].join('\n'),
    );

    expect(migration).toEqual({
      className: 'Contract1',
      phase: MigrationPhase.Contract,
      upSql: ['DROP TABLE a', 'ALTER TABLE "?" DROP COLUMN "?" CASCADE'],
      upCalls: ['query', 'query'],
    });
  });

  it('treats a class without phase, or with a phase that is not the enum, as an expansion', () => {
    const migrations = scanner.scan(
      'm.ts',
      [
        'export class NoPhase { async up() {} }',
        "export class TextPhase { readonly phase = 'contract'; async up() {} }",
        'export class OtherEnum { readonly phase = Other.Contract; async up() {} }',
        'export class UnknownMember { readonly phase = MigrationPhase.Later; async up() {} }',
        'export class ExplicitExpand { readonly phase = MigrationPhase.Expand; async up() {} }',
      ].join('\n'),
    );

    expect(migrations.map((migration) => migration.phase)).toEqual([
      MigrationPhase.Expand,
      MigrationPhase.Expand,
      MigrationPhase.Expand,
      MigrationPhase.Expand,
      MigrationPhase.Expand,
    ]);
  });

  it('skips classes without an up method and keeps nested ones', () => {
    const migrations = scanner.scan(
      'm.ts',
      [
        'export class Helper { run() {} }',
        'export const factory = () => class { async up() { return "TRUNCATE x"; } };',
        "export class Quoted { async 'up'() {} }",
      ].join('\n'),
    );

    expect(migrations).toEqual([
      {
        className: '',
        phase: MigrationPhase.Expand,
        upSql: ['TRUNCATE x'],
        upCalls: [],
      },
      {
        className: 'Quoted',
        phase: MigrationPhase.Expand,
        upSql: [],
        upCalls: [],
      },
    ]);
  });

  it('reads an abstract up without a body as writing nothing', () => {
    const [migration] = scanner.scan(
      'm.ts',
      'export abstract class Base { abstract up(): Promise<void>; }',
    );

    expect(migration?.upSql).toEqual([]);
  });

  it('names the methods up calls on its query runner, not those it calls on this', () => {
    const [migration] = scanner.scan(
      'm.ts',
      [
        'export class Calls {',
        '  async up(q) {',
        "    await q.dropColumn('tasks', 'notes');",
        "    await q.renameColumn('tasks', 'a', 'b');",
        "    await q?.dropTable('x');",
        '    await this.helper(q);',
        '  }',
        '  private async helper(q) {',
        "    await q.clearTable('y');",
        '  }',
        '}',
      ].join('\n'),
    );

    expect(migration?.upCalls).toEqual([
      'dropColumn',
      'renameColumn',
      'dropTable',
      'clearTable',
    ]);
  });

  it('follows the constants and functions of the file that up names', () => {
    const [migration] = scanner.scan(
      'm.ts',
      [
        "const DROP = 'ALTER TABLE tasks DROP COLUMN notes';",
        "const STATEMENTS = ['DROP TABLE a', `DROP TABLE ${'b'}`];",
        "const query = 'NOT REACHED';",
        'function rename() {',
        "  return 'ALTER TABLE c RENAME TO d';",
        '}',
        "const truncate = () => 'TRUNCATE e';",
        'export class Constants {',
        '  async up(q) {',
        '    await q.query(DROP);',
        '    for (const sql of STATEMENTS) await q.query(sql);',
        '    await q.query(rename());',
        '    await q.query(truncate());',
        '  }',
        '}',
      ].join('\n'),
    );

    expect(migration?.upSql).toEqual([
      'ALTER TABLE tasks DROP COLUMN notes',
      'DROP TABLE a',
      'DROP TABLE ?',
      'b',
      'ALTER TABLE c RENAME TO d',
      'TRUNCATE e',
    ]);
  });

  it('follows the members of its class that up uses through this or the class name', () => {
    const [migration] = scanner.scan(
      'm.ts',
      [
        'export class Members {',
        "  private static readonly SQL = 'DROP SCHEMA s';",
        "  private readonly other = 'DROP TYPE t';",
        '  async up(q) {',
        '    await this.dropNotes(q);',
        '    await q.query(Members.SQL);',
        '    await q.query(this.other);',
        '  }',
        '  private async dropNotes(q) {',
        "    await q.query('ALTER TABLE tasks DROP COLUMN notes');",
        '    await this.dropNotes(q);',
        '  }',
        '  async down(q) {',
        "    await q.query('NOT REACHED');",
        '  }',
        '}',
      ].join('\n'),
    );

    expect(migration?.upSql).toEqual([
      'ALTER TABLE tasks DROP COLUMN notes',
      'DROP SCHEMA s',
      'DROP TYPE t',
    ]);
  });
});
