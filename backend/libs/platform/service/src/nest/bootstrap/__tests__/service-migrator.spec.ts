import { StaticShardLister } from '@platform/persistence/test-utils';
import { ShardRegistrationOutcome } from '@platform/sharding';
import { ServiceErrorCode } from '../../../errors/service-error-code.enum.ts';
import { MigrationTarget } from '../../../migration-target.enum.ts';
import {
  InMemoryShardRegistry,
  ServiceDefinitionBuilder,
} from '../../../__tests__/utils/index.ts';
import { ShardMoveCommand } from '../../../shards/move/shard-move-command.enum.ts';
import { ShardRegistrar } from '../../../shards/shard-registrar.ts';
import { ServiceMigrator } from '../service-migrator.ts';
import { FixedContextFactory } from './utils/fixed-context-factory.ts';
import { RecordingMigrationContext } from './utils/recording-migration-context.ts';
import { FakeMigrationRunner } from './utils/fake-migration-runner.ts';
import { MigrationRunnerCall } from './utils/migration-runner-call.enum.ts';
import { RecordingConsole } from './utils/recording-console.ts';
import { MigrateExitCode } from '../migrate-exit-code.enum.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const CATALOG_REPORT = { database: 'catalog', applied: ['CatalogProbe'] };
const SHARD_LOCATIONS = [
  { logicalShard: 'svc_shard_0', instance: 'main' },
  { logicalShard: 'svc_shard_1', instance: 'main' },
];
const SHARD_REPORTS = [
  { database: 'svc_shard_0', applied: ['ShardProbe'] },
  { database: 'svc_shard_1', applied: [] },
];

describe('ServiceMigrator', () => {
  const definition =
    ServiceDefinitionBuilder.aDefinition('migrator-probe').build();
  let runner: FakeMigrationRunner;
  let registry: InMemoryShardRegistry;
  let app: RecordingMigrationContext;
  let contexts: FixedContextFactory;

  beforeEach(async () => {
    runner = new FakeMigrationRunner(CATALOG_REPORT, SHARD_REPORTS);
    registry = new InMemoryShardRegistry();
    app = new RecordingMigrationContext(
      runner,
      new StaticShardLister(SHARD_LOCATIONS),
      new ShardRegistrar(
        registry,
        { svc_shard_0: 'main' },
        new RecordingLogger(),
      ),
    );
    contexts = new FixedContextFactory(await app.create());
  });

  const REGISTRATIONS = [
    {
      logicalShard: 'svc_shard_0',
      declared: 'main',
      stored: 'main',
      outcome: ShardRegistrationOutcome.Registered,
    },
  ];

  it.each([
    [
      MigrationTarget.Catalog,
      {
        target: MigrationTarget.Catalog,
        databases: [CATALOG_REPORT],
        registrations: REGISTRATIONS,
      },
    ],
    [
      MigrationTarget.Shards,
      {
        target: MigrationTarget.Shards,
        databases: SHARD_REPORTS,
        registrations: [],
      },
    ],
    [
      MigrationTarget.All,
      {
        target: MigrationTarget.All,
        databases: [CATALOG_REPORT, ...SHARD_REPORTS],
        registrations: REGISTRATIONS,
      },
    ],
  ])('returns the reports of the %s target', async (target, expected) => {
    await expect(
      new ServiceMigrator(contexts).run(definition, target, { env: {} }),
    ).resolves.toEqual(expected);
  });

  it.each([
    [MigrationTarget.Catalog, [{ method: MigrationRunnerCall.Catalog }]],
    [
      MigrationTarget.Shards,
      [
        { method: MigrationRunnerCall.Shard, location: SHARD_LOCATIONS[0] },
        { method: MigrationRunnerCall.Shard, location: SHARD_LOCATIONS[1] },
      ],
    ],
    [
      MigrationTarget.All,
      [
        { method: MigrationRunnerCall.Catalog },
        { method: MigrationRunnerCall.Shard, location: SHARD_LOCATIONS[0] },
        { method: MigrationRunnerCall.Shard, location: SHARD_LOCATIONS[1] },
      ],
    ],
  ])(
    'asks the runner only for the %s databases, in directory order',
    async (target, expectedCalls) => {
      await new ServiceMigrator(contexts).run(definition, target, { env: {} });

      expect(runner.calls).toEqual(expectedCalls);
    },
  );

  it('registers the declared shards only after the catalog migration', async () => {
    runner.failWith(new Error('the catalog does not migrate'));

    await expect(
      new ServiceMigrator(contexts).run(definition, MigrationTarget.All, {
        env: {},
      }),
    ).rejects.toThrow('the catalog does not migrate');
    expect(registry.instances.size).toBe(0);
  });

  it('registers no shard for the shards target', async () => {
    await new ServiceMigrator(contexts).run(
      definition,
      MigrationTarget.Shards,
      {
        env: {},
      },
    );

    expect(registry.instances.size).toBe(0);
  });

  it.each([
    MigrationTarget.Catalog,
    MigrationTarget.Shards,
    MigrationTarget.All,
  ])(
    'closes the application once and rethrows the failure of the %s target',
    async (target) => {
      const failure = new Error('the database does not respond');
      runner.failWith(failure);

      await expect(
        new ServiceMigrator(contexts).run(definition, target, { env: {} }),
      ).rejects.toBe(failure);
      expect(app.closeCount).toBe(1);
    },
  );

  it('closes the application once after a successful run', async () => {
    await new ServiceMigrator(contexts).run(definition, MigrationTarget.All, {
      env: {},
    });

    expect(app.closeCount).toBe(1);
  });

  it('rejects an invalid definition without creating the application', async () => {
    const invalid = ServiceDefinitionBuilder.aDefinition('migrator-probe')
      .with({ name: 'other' })
      .build();

    await expect(
      new ServiceMigrator(contexts).run(invalid, MigrationTarget.Catalog, {
        env: {},
      }),
    ).rejects.toMatchObject({ code: ServiceErrorCode.InvalidDefinition });
    expect(contexts.created).toBe(0);
  });

  describe('command', () => {
    let output: RecordingConsole;

    beforeEach(() => {
      output = new RecordingConsole();
    });

    it('migrates every database when no target is given and prints the report', async () => {
      await expect(
        new ServiceMigrator(contexts, output).command(definition, [], {
          env: {},
        }),
      ).resolves.toBe(MigrateExitCode.Success);
      expect(output.logged.map((line) => JSON.parse(String(line)))).toEqual([
        {
          target: MigrationTarget.All,
          databases: [CATALOG_REPORT, ...SHARD_REPORTS],
          registrations: REGISTRATIONS,
        },
      ]);
    });

    it('migrates the target of the first argument', async () => {
      await new ServiceMigrator(contexts, output).command(
        definition,
        [MigrationTarget.Catalog],
        { env: {} },
      );

      expect(runner.calls).toEqual([{ method: MigrationRunnerCall.Catalog }]);
    });

    it('prints the usage and creates nothing for an unknown target', async () => {
      await expect(
        new ServiceMigrator(contexts, output).command(definition, ['tables'], {
          env: {},
        }),
      ).resolves.toBe(MigrateExitCode.Usage);
      expect(output.errors).toEqual([
        'Usage: migrate [catalog|shards|all]\n' +
          '       migrate move-shard|abort-shard-move <logical shard> <instance>',
      ]);
      expect(contexts.created).toBe(0);
    });

    it.each([
      [ShardMoveCommand.Move, true],
      [ShardMoveCommand.Abort, false],
    ])(
      'runs %s on the shard and instance it names, prints the report and closes the target pool',
      async (command, moved) => {
        await expect(
          new ServiceMigrator(contexts, output).command(
            definition,
            [command, 'svc_shard_0', 'second'],
            { env: {} },
          ),
        ).resolves.toBe(MigrateExitCode.Success);

        const request = { logicalShard: 'svc_shard_0', target: 'second' };
        expect(app.mover.calls).toEqual([
          {
            method: command === ShardMoveCommand.Move ? 'move' : 'abort',
            request,
          },
        ]);
        expect(output.logged.map((line) => JSON.parse(String(line)))).toEqual([
          {
            logicalShard: 'svc_shard_0',
            from: 'main',
            to: 'second',
            moved,
            tables: [],
          },
        ]);
        expect(app.mover.closedSides).toBe(1);
        expect(runner.calls).toEqual([]);
      },
    );

    it('prints the usage when a move lacks its shard or instance', async () => {
      await expect(
        new ServiceMigrator(contexts, output).command(
          definition,
          [ShardMoveCommand.Move, 'svc_shard_0'],
          { env: {} },
        ),
      ).resolves.toBe(MigrateExitCode.Usage);
      expect(contexts.created).toBe(0);
    });

    it('prints the failure instead of throwing it', async () => {
      const failure = new Error('the database does not respond');
      runner.failWith(failure);

      await expect(
        new ServiceMigrator(contexts, output).command(definition, [], {
          env: {},
        }),
      ).resolves.toBe(MigrateExitCode.Failed);
      expect(output.errors).toEqual([failure]);
      expect(output.logged).toEqual([]);
    });
  });
});
