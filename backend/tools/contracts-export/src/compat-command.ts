import type { ContractCompatibility } from './contract-compatibility.ts';
import type { ContractSnapshotLoader } from './contract-snapshot-loader.ts';
import { ExitCode } from './export-constants.ts';
import type { Output } from './output.ts';
import type { RevisionTrees } from './revision-trees.ts';
import type { SourceTree } from './source-tree.ts';

const BASE_OPTION = '--base=';
const USAGE = 'Usage: contracts-export compat --base=<git revision>';

/** `compat` subcommand: rejects a contract version removed since the base while the topology still uses it. */
export class CompatCommand {
  /**
   * @param loader Reads the contracts and topology of a tree.
   * @param compatibility Compares two snapshots.
   * @param workingTree The tree on disk, with the contracts already exported.
   * @param revisions Opens the tree at a git revision.
   * @param output Where the lines go.
   */
  constructor(
    private readonly loader: ContractSnapshotLoader,
    private readonly compatibility: ContractCompatibility,
    private readonly workingTree: SourceTree,
    private readonly revisions: RevisionTrees,
    private readonly output: Output,
  ) {}

  /**
   * Compares the exported contracts with those of the base revision.
   * @param args Arguments after the subcommand: `--base=<revision>`.
   * @returns Success when no removed version is in use, Failure with one line per one, Usage without a base.
   */
  async run(args: readonly string[]): Promise<ExitCode> {
    const base =
      args.length === 1 && args[0]?.startsWith(BASE_OPTION)
        ? args[0].slice(BASE_OPTION.length)
        : '';
    if (base === '') {
      this.output.error(USAGE);
      return ExitCode.Usage;
    }
    const [before, after] = await Promise.all([
      this.revisions.at(base).then((tree) => this.loader.load(tree)),
      this.loader.load(this.workingTree),
    ]);
    const violations = this.compatibility.check(before, after);
    if (violations.length > 0) {
      for (const violation of violations) this.output.error(violation);
      return ExitCode.Failure;
    }
    this.output.info(
      `No contract version removed since ${base} is still in use.`,
    );
    return ExitCode.Success;
  }
}
