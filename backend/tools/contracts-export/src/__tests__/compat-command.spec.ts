import { CompatCommand } from '../compat-command.js';
import { ContractCompatibility } from '../contract-compatibility.js';
import { ContractSnapshotLoader } from '../contract-snapshot-loader.js';
import { ExitCode } from '../export-constants.js';
import { RevisionTrees } from '../revision-trees.js';
import type { SourceTree } from '../source-tree.js';
import { ContractTrees } from './utils/contract-trees.js';
import { RecordingOutput } from './utils/recording-output.js';

const UPDATED = 'tasks.task.updated.v1';
const TOPOLOGY = {
  queues: [
    {
      name: 'reports-projections',
      consumer: 'reports',
      subscriptions: [{ topic: 'tasks-events', filterTypes: [UPDATED] }],
    },
  ],
};

class FixedRevisionTrees extends RevisionTrees {
  readonly opened: string[] = [];

  constructor(private readonly tree: SourceTree) {
    super();
  }

  override at(revision: string): Promise<SourceTree> {
    this.opened.push(revision);
    return Promise.resolve(this.tree);
  }
}

function commandOver(
  head: SourceTree,
  base: SourceTree,
): {
  command: CompatCommand;
  output: RecordingOutput;
  revisions: FixedRevisionTrees;
} {
  const output = new RecordingOutput();
  const revisions = new FixedRevisionTrees(base);
  const command = new CompatCommand(
    new ContractSnapshotLoader(),
    new ContractCompatibility(),
    head,
    revisions,
    output,
  );
  return { command, output, revisions };
}

describe('CompatCommand', () => {
  const base = ContractTrees.of(
    [{ service: 'tasks', events: [{ type: UPDATED }] }],
    TOPOLOGY,
  );

  it('fails when a removed event version is still consumed', async () => {
    const { command, output, revisions } = commandOver(
      ContractTrees.of([{ service: 'tasks', events: [] }], TOPOLOGY),
      base,
    );

    await expect(command.run(['--base=origin/main'])).resolves.toBe(
      ExitCode.Failure,
    );
    expect(revisions.opened).toEqual(['origin/main']);
    expect(output.errorLines).toEqual([
      `tasks removes event ${UPDATED}, which queue reports-projections of reports still subscribes to`,
    ]);
  });

  it('passes when nothing in use was removed', async () => {
    const { command, output } = commandOver(base, base);

    await expect(command.run(['--base=main'])).resolves.toBe(ExitCode.Success);
    expect(output.infoLines).toEqual([
      'No contract version removed since main is still in use.',
    ]);
  });

  it.each([[[]], [['--base=']], [['main']], [['--base=a', '--base=b']]])(
    'prints the usage for %j',
    async (args) => {
      const { command, output, revisions } = commandOver(base, base);

      await expect(command.run(args)).resolves.toBe(ExitCode.Usage);
      expect(revisions.opened).toEqual([]);
      expect(output.errorLines).toEqual([
        'Usage: contracts-export compat --base=<git revision>',
      ]);
    },
  );
});
