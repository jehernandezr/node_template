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
      'DROP TABLE b',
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

  it('binds a name by its scope, so a local of down does not reach up', () => {
    const [migration] = scanner.scan(
      'm.ts',
      [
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
    );

    expect(migration?.upSql).toEqual([
      'ALTER TABLE tasks ADD COLUMN notes text',
    ]);
  });

  it('does not follow an object key named like a constant, and follows a shorthand value', () => {
    const [migration] = scanner.scan(
      'm.ts',
      [
        "const drop = 'DROP TABLE a';",
        "const rename = 'ALTER TABLE b RENAME TO c';",
        'export class Keys {',
        '  async up(q) {',
        "    await q.run({ drop: 'SELECT 1' });",
        '    await q.run({ rename });',
        '  }',
        '}',
      ].join('\n'),
    );

    expect(migration?.upSql).toEqual(['SELECT 1', 'ALTER TABLE b RENAME TO c']);
  });

  it('joins concatenated literals and templates built from constants before matching', () => {
    const [migration] = scanner.scan(
      'm.ts',
      [
        "const TABLE = 'ALTER TABLE tasks';",
        "const DROP = 'DROP COLUMN notes';",
        'export class Joined {',
        '  async up(q) {',
        "    await q.query('ALTER TABLE tasks ' + 'DROP COLUMN a');",
        '    await q.query(`${TABLE} ${DROP}`);',
        "    await q.query(TABLE + ' ' + (column + ' x'));",
        '  }',
        '}',
      ].join('\n'),
    );

    expect(migration?.upSql).toEqual(
      expect.arrayContaining([
        'ALTER TABLE tasks DROP COLUMN a',
        'ALTER TABLE tasks DROP COLUMN notes',
        'ALTER TABLE tasks ? x',
      ]),
    );
  });

  it('names a method called through element access with a literal key', () => {
    const [migration] = scanner.scan(
      'm.ts',
      [
        'export class Element {',
        '  async up(q) {',
        "    await q['dropColumn']('tasks', 'notes');",
        '    await q[name]();',
        '  }',
        '}',
      ].join('\n'),
    );

    expect(migration?.upCalls).toEqual(['dropColumn']);
  });
});
