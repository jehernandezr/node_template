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
      { className: '', phase: MigrationPhase.Expand, upSql: ['TRUNCATE x'] },
      { className: 'Quoted', phase: MigrationPhase.Expand, upSql: [] },
    ]);
  });

  it('reads an abstract up without a body as writing nothing', () => {
    const [migration] = scanner.scan(
      'm.ts',
      'export abstract class Base { abstract up(): Promise<void>; }',
    );

    expect(migration?.upSql).toEqual([]);
  });
});
