import type { MigrationFiles } from './migration-files.js';
import type { MigrationSafetyCheck } from './migration-safety-check.js';

/** Exit codes of the command. */
export enum MigrationSafetyExit {
  Safe = 0,
  Unsafe = 1,
  Usage = 2,
}

const USAGE =
  'Usage: migration-safety <folder>...: rejects a destructive or tightening statement in the up() of a migration without readonly phase = MigrationPhase.Contract';

/** `migration-safety` command: checks the migrations under the folders it receives. */
export class MigrationSafetyCommand {
  constructor(
    private readonly files: MigrationFiles,
    private readonly check: MigrationSafetyCheck,
    private readonly write: (line: string) => void,
  ) {}

  /**
   * Checks every migration under the given folders.
   * @param argv Folders to search, at least one.
   * @returns The exit code: 0 when every migration is safe, 1 with one line per unsafe class, 2 without folders.
   */
  async run(argv: readonly string[]): Promise<MigrationSafetyExit> {
    if (argv.length === 0) {
      this.write(USAGE);
      return MigrationSafetyExit.Usage;
    }
    const sources = await this.files.under(argv);
    const violations = this.check.check(sources);
    if (violations.length > 0) {
      for (const violation of violations) this.write(violation);
      return MigrationSafetyExit.Unsafe;
    }
    this.write(
      `${sources.length} migration files: no destructive or tightening statement outside MigrationPhase.Contract.`,
    );
    return MigrationSafetyExit.Safe;
  }
}
