import { DestructiveSqlDetector } from '../destructive-sql-detector.js';
import { MigrationFiles } from '../migration-files.js';
import { MigrationSafetyCheck } from '../migration-safety-check.js';
import {
  MigrationSafetyCommand,
  MigrationSafetyExit,
} from '../migration-safety-command.js';
import type { MigrationSource } from '../migration-source.type.js';
import { MigrationSourceScanner } from '../migration-source-scanner.js';
import { ReviewedTightenings } from '../reviewed-tightenings.js';

class FixedMigrationFiles extends MigrationFiles {
  readonly requested: (readonly string[])[] = [];

  constructor(private readonly sources: MigrationSource[]) {
    super();
  }

  override under(roots: readonly string[]): Promise<MigrationSource[]> {
    this.requested.push(roots);
    return Promise.resolve(this.sources);
  }
}

const DROP = {
  path: 'apps/tasks/migrations/1-Drop.ts',
  text: "export class Drop1 { async up(q) { await q.query('DROP TABLE tasks'); } }",
};
const ADD = {
  path: 'apps/tasks/migrations/2-Add.ts',
  text: "export class Add2 { async up(q) { await q.query('ALTER TABLE tasks ADD notes text'); } }",
};

function commandOver(sources: MigrationSource[]): {
  command: MigrationSafetyCommand;
  files: FixedMigrationFiles;
  lines: string[];
} {
  const files = new FixedMigrationFiles(sources);
  const lines: string[] = [];
  const command = new MigrationSafetyCommand(
    files,
    new MigrationSafetyCheck(
      new MigrationSourceScanner(),
      new DestructiveSqlDetector(),
      new ReviewedTightenings(),
    ),
    (line) => lines.push(line),
  );
  return { command, files, lines };
}

describe('MigrationSafetyCommand', () => {
  it('fails with one line per unsafe migration', async () => {
    const { command, files, lines } = commandOver([DROP, ADD]);

    await expect(command.run(['apps', 'libs'])).resolves.toBe(
      MigrationSafetyExit.Unsafe,
    );
    expect(files.requested).toEqual([['apps', 'libs']]);
    expect(lines).toEqual([
      `${DROP.path}: Drop1 runs DROP TABLE in up() without readonly phase = MigrationPhase.Contract`,
    ]);
  });

  it('passes when every migration only expands', async () => {
    const { command, lines } = commandOver([ADD]);

    await expect(command.run(['apps'])).resolves.toBe(MigrationSafetyExit.Safe);
    expect(lines).toEqual([
      '1 migration files: no destructive or tightening statement outside MigrationPhase.Contract.',
    ]);
  });

  it('prints the usage without folders', async () => {
    const { command, files, lines } = commandOver([DROP]);

    await expect(command.run([])).resolves.toBe(MigrationSafetyExit.Usage);
    expect(files.requested).toEqual([]);
    expect(lines[0]).toMatch(/^Usage: migration-safety/);
  });
});
