import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import tsParser from '@typescript-eslint/parser';
import { Linter } from 'eslint';
import { amountColumnRule } from '../../../../backend/apps/billing/eslint.config.mjs';
import { guardsPlugin } from '../../../../backend/eslint.guards.mjs';

/** Lints a snippet as if it lived at a path of the backend, with the guard rules only. */
class GuardRulesHarness {
  constructor() {
    this.linter = new Linter({ configType: 'flat' });
  }

  /**
   * Lists the guard rules a snippet breaks.
   * @param {string} filename Path of the snippet from the repository root.
   * @param {string} code TypeScript source.
   * @returns {string[]} The rule id of each report, in order.
   */
  reported(filename, code) {
    return this.linter
      .verify(
        code,
        [
          {
            files: ['**/*.ts'],
            languageOptions: { parser: tsParser },
            plugins: { guards: guardsPlugin },
            rules: {
              'guards/no-jest-doubles': 'error',
              'guards/no-new-collaborator': 'error',
              'guards/no-global-module': 'error',
              'guards/no-own-test-server': 'error',
              'guards/no-module-in-index': 'error',
              'guards/no-node-env-read': 'error',
              'guards/no-bare-interval': 'error',
              'guards/no-raw-query': 'error',
              'guards/no-hand-written-sql': 'error',
              'guards/no-string-condition': 'error',
              'guards/no-local-duration': 'error',
              'guards/no-shard-scope': 'error',
              'guards/no-manual-routing': 'error',
              'guards/no-fixed-test-data': 'error',
              'guards/relative-import-ts-extension': 'error',
              'guards/no-undefined-absence': 'error',
            },
          },
        ],
        { filename: join(process.cwd(), filename) },
      )
      .map((message) => message.ruleId);
  }
}

const harness = new GuardRulesHarness();
const SPEC = 'backend/libs/platform/x/src/__tests__/x.spec.ts';
const CORE = 'backend/apps/tasks/src/modules/tasks/application/assign-task.ts';

describe('guards/no-jest-doubles', () => {
  it('rejects jest.fn, jest.spyOn, jest.mock and jest.replaceProperty', () => {
    assert.deepEqual(
      harness.reported(
        SPEC,
        "jest.mock('x');\nconst f = jest.fn();\njest.spyOn(Math, 'max');\njest.replaceProperty(process, 'env', {});\n",
      ),
      Array(4).fill('guards/no-jest-doubles'),
    );
  });

  it('accepts the Jest helpers that are not doubles', () => {
    assert.deepEqual(
      harness.reported(SPEC, 'jest.setTimeout(10);\njest.useFakeTimers();\n'),
      [],
    );
  });
});

describe('guards/no-new-collaborator', () => {
  it('rejects building a use case or repository by hand in application code', () => {
    assert.deepEqual(
      harness.reported(
        CORE,
        'const a = new TaskRepository();\nconst b = new AssignTaskUseCase(a);\n',
      ),
      ['guards/no-new-collaborator', 'guards/no-new-collaborator'],
    );
  });

  it('rejects building a fence or a gate by hand in library code', () => {
    assert.deepEqual(
      harness.reported(
        'backend/libs/platform/persistence/src/tenant-maintenance-session.ts',
        'const a = new TenantWriteFence();\nconst b = new DirectoryWriteGate(a);\n',
      ),
      ['guards/no-new-collaborator', 'guards/no-new-collaborator'],
    );
  });

  it('accepts value objects, errors and web platform classes', () => {
    assert.deepEqual(
      harness.reported(
        CORE,
        "const a = new Money(1);\nconst b = new Error('x');\nconst c = new AbortController();\n",
      ),
      [],
    );
  });

  it('accepts the files that compose the graph', () => {
    for (const file of [
      SPEC,
      'backend/apps/tasks/src/modules/tasks/tasks.module.ts',
      'backend/libs/platform/x/src/nest/x.providers.ts',
      'backend/libs/platform/x/src/x-store-selector.ts',
      'backend/apps/tasks/src/entrypoints/http.ts',
      'backend/tools/contracts-export/src/main.ts',
    ]) {
      assert.deepEqual(
        harness.reported(file, 'const a = new TaskRepository();\n'),
        [],
        file,
      );
    }
  });
});

describe('guards/no-own-test-server', () => {
  const harnessFile =
    'backend/libs/platform/x/src/__tests__/utils/orders-test-database.ts';

  it('rejects a harness that starts its own PostgreSQL or Valkey container', () => {
    assert.deepEqual(
      harness.reported(
        harnessFile,
        "const a = new PostgreSqlContainer('postgres:17');\nconst b = new GenericContainer('valkey/valkey-bundle:8.1');\nconst c = new GenericContainer(OrdersValkey.IMAGE);\n",
      ),
      Array(3).fill('guards/no-own-test-server'),
    );
  });

  it('accepts other containers and the hosts that need servers of their own', () => {
    assert.deepEqual(
      harness.reported(
        harnessFile,
        "const a = new GenericContainer('axllent/mailpit:v1.27');\n",
      ),
      [],
    );
    for (const file of [
      'backend/libs/platform/adapters/valkey/src/__tests__/utils/servers/dedicated-valkey-host.ts',
      'backend/libs/platform/adapters/valkey/src/__tests__/utils/servers/valkey-cluster-test-server.ts',
      'backend/libs/platform/tenant-move/src/nest/__tests__/utils/region-servers.ts',
    ]) {
      assert.deepEqual(
        harness.reported(
          file,
          "const a = new PostgreSqlContainer('postgres:17-alpine');\nconst b = new GenericContainer(DedicatedValkeyHost.IMAGE);\n",
        ),
        [],
        file,
      );
    }
  });
});

describe('guards/no-global-module', () => {
  const module =
    "import { Global, Module } from '@nestjs/common';\n@Global()\n@Module({})\nexport class TasksSupportModule {}\n";

  it('rejects @Global() in a service module', () => {
    assert.deepEqual(
      harness.reported(
        'backend/apps/tasks/src/support/support.module.ts',
        module,
      ),
      ['guards/no-global-module'],
    );
  });

  it('accepts @Global() in a platform library', () => {
    assert.deepEqual(
      harness.reported('backend/libs/platform/x/src/nest/x.module.ts', module),
      [],
    );
  });
});

describe('guards/no-module-in-index', () => {
  const INDEX = 'backend/apps/notifications/src/modules/push/index.ts';

  it('rejects a module index.ts that re-exports a Nest module', () => {
    assert.deepEqual(
      harness.reported(
        INDEX,
        "export { PushModule } from './push.module.ts';\nexport * from './other.module.ts';\n",
      ),
      ['guards/no-module-in-index', 'guards/no-module-in-index'],
    );
  });

  it('accepts facades and types in index.ts and the Nest module in its own file', () => {
    assert.deepEqual(
      harness.reported(
        INDEX,
        "export { PushFacade } from './application/push.facade.ts';\nexport type { PushMessage } from './domain/push-message.ts';\n",
      ),
      [],
    );
    assert.deepEqual(
      harness.reported(
        'backend/apps/notifications/src/modules/push/push.module.ts',
        "export { PushCoreModule } from './push-core.module.ts';\n",
      ),
      [],
    );
  });
});

describe('guards/no-raw-query', () => {
  const SQL =
    "await manager.query('SELECT 1');\nmanager.createQueryBuilder().select();\n";

  it('rejects raw SQL in application code', () => {
    for (const file of [
      CORE,
      'backend/apps/reports/src/modules/projections/application/report-tenants.ts',
    ]) {
      assert.deepEqual(
        harness
          .reported(file, SQL)
          .filter((rule) => rule === 'guards/no-raw-query'),
        ['guards/no-raw-query', 'guards/no-raw-query'],
      );
    }
  });

  it('accepts raw SQL in module adapters, migrations, tests and the platform libraries', () => {
    for (const file of [
      'backend/apps/tasks/src/modules/tasks/adapters/typeorm-task-maintenance.ts',
      'backend/apps/tasks/src/modules/tasks/adapters/migrations/1796000100000-CreateTasks.ts',
      'backend/tools/platform-smoke/src/orders/create-smoke-orders.migration.ts',
      'backend/apps/tasks/src/__tests__/tasks-app.int.spec.ts',
      'backend/libs/platform/persistence/src/tenant-write-fence.ts',
    ]) {
      assert.deepEqual(
        harness
          .reported(file, SQL)
          .filter((rule) => rule === 'guards/no-raw-query'),
        [],
      );
    }
  });
});

describe('guards/no-hand-written-sql', () => {
  const SQL = "await manager.query('SELECT 1');\n";

  it('rejects SQL written by hand in an adapter and in a platform library', () => {
    for (const file of [
      'backend/apps/tasks/src/modules/tasks/adapters/typeorm-task-maintenance.ts',
      'backend/libs/platform/persistence/src/catalog-data-source.ts',
      'backend/libs/platform/persistence/src/tenant-write-fence.ts',
      'backend/libs/platform/tenant-move/src/transfer/batch/transfer-checkpoints.ts',
    ]) {
      assert.ok(
        harness.reported(file, SQL).includes('guards/no-hand-written-sql'),
      );
    }
  });

  it('accepts SQL in migrations, tests, entity queries, the tenant-move copy engine and the shard move', () => {
    for (const file of [
      'backend/apps/tasks/src/modules/tasks/adapters/migrations/1796000100000-CreateTasks.ts',
      'backend/tools/platform-smoke/src/orders/create-smoke-orders.migration.ts',
      'backend/apps/tasks/src/__tests__/tasks-app.int.spec.ts',
      'backend/libs/platform/persistence/src/entity-queries.ts',
      'backend/libs/platform/tenant-move/src/transfer/batch/table-copier.ts',
      'backend/libs/platform/tenant-move/src/transfer/logical/logical-replication-transfer.ts',
      'backend/libs/platform/service/src/shards/move/shard-replication.ts',
    ]) {
      assert.ok(
        !harness.reported(file, SQL).includes('guards/no-hand-written-sql'),
      );
    }
  });

  it('accepts a query builder', () => {
    assert.deepEqual(
      harness.reported(
        'backend/apps/tasks/src/modules/tasks/adapters/typeorm-task-maintenance.ts',
        'manager.createQueryBuilder().select();\n',
      ),
      [],
    );
  });
});

describe('guards/no-string-condition', () => {
  const ADAPTER =
    'backend/apps/tasks/src/modules/tasks/adapters/typeorm-task.repository.ts';
  const rule = 'guards/no-string-condition';

  it('rejects SQL text in a condition, an ordering or a selection of a service', () => {
    for (const code of [
      "query.where('task.tenantId = :tenantId', { tenantId });\n",
      "query.andWhere(`task.id < ${'$'}{after}`);\n",
      "query.orderBy('task.id', 'DESC');\n",
      "query.select(['task.id']).addSelect('SUM(task.points)', 'sum');\n",
    ]) {
      assert.ok(harness.reported(ADAPTER, code).includes(rule), code);
    }
  });

  it('rejects Raw in a criteria of a service', () => {
    assert.ok(
      harness
        .reported(
          ADAPTER,
          "manager.find(TaskEntity, { where: { id: Raw((c) => `${'$'}{c} > 1`) } });\n",
        )
        .includes(rule),
    );
  });

  it('accepts typed criteria and calls named like the methods that take no text', () => {
    assert.deepEqual(
      harness.reported(
        ADAPTER,
        [
          "manager.find(TaskEntity, { where: { tenantId, id: LessThan(after) }, order: { id: 'DESC' } });",
          'query.where({ id, tenantId }).orderBy(order);',
          'new PaymentProviderSelector().select(settings.values);',
          '',
        ].join('\n'),
      ),
      [],
    );
  });

  it('accepts SQL text in the platform libraries, the migrations and the tests', () => {
    for (const file of [
      'backend/libs/platform/adapters/postgres/src/stores/outbox-claim-query.ts',
      'backend/apps/tasks/src/modules/tasks/adapters/migrations/1796000100000-CreateTasks.ts',
      'backend/apps/tasks/src/__tests__/tasks-app.int.spec.ts',
    ]) {
      assert.ok(
        !harness
          .reported(file, "query.where('o.status = :status');\n")
          .includes(rule),
        file,
      );
    }
  });
});

describe('eslint.baseline.json', () => {
  const baseline = JSON.parse(
    readFileSync(join(process.cwd(), 'backend/eslint.baseline.json'), 'utf8'),
  );
  const patterns = {
    'no-global-module': /@Global\(\)/,
    'no-shard-scope':
      /\b(ShardScopes?|inTenantShard|inUserShard|TenantContext)\b/,
    'no-new-collaborator':
      /new [A-Z][A-Za-z0-9]*(UseCase|Repository|Facade|Service|Job|Consumer|Controller|Store|Publisher|Gateway|Handler|Client|Relay|Dispatcher|Scheduler|Fence|Gate)\(/,
    'no-undefined-absence':
      /\|\s*undefined\b|\bundefined\s*\||return undefined\b/,
    'no-hand-written-sql': /\.query\(/,
    'no-fixed-test-data':
      /[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|new Date\(\s*['"`0-9)]|Date\.now\(|Math\.random\(|new (SystemClock|SystemRandomSource)\(|as unknown as/i,
  };

  it('lists only files that still break their rule, so the list can only shrink', () => {
    for (const [rule, files] of Object.entries(baseline)) {
      for (const file of files) {
        const text = readFileSync(join(process.cwd(), 'backend', file), 'utf8');
        assert.match(text, patterns[rule], `${file} no longer breaks ${rule}`);
      }
    }
  });

  it('does not grow past the count recorded when the rules were added', () => {
    assert.ok(baseline['no-global-module'].length <= 7);
    assert.ok(baseline['no-new-collaborator'].length <= 1);
    assert.ok(baseline['no-shard-scope'].length <= 100);
    assert.ok(baseline['no-undefined-absence'].length <= 4);
    assert.equal(baseline['no-hand-written-sql'].length, 0);
    assert.ok(baseline['no-fixed-test-data'].length <= 0);
  });
});

describe('guards/no-fixed-test-data', () => {
  const rule = 'guards/no-fixed-test-data';
  const UTIL =
    'backend/apps/tasks/src/modules/tasks/__tests__/utils/tasks-harness.ts';

  it('rejects UUIDv7 literals, literal dates, real time and randomness, and forced casts in a test', () => {
    assert.deepEqual(
      harness
        .reported(
          SPEC,
          [
            "const tenant = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01';",
            'const path = `/tenants/0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01`;',
            "const at = new Date('2026-01-01T00:00:00.000Z');",
            'const now = new Date();',
            'const ms = Date.now();',
            'const roll = Math.random();',
            'const clock = new SystemClock();',
            'const ids = new UuidV7IdGenerator(clock, new SystemRandomSource());',
            'const port = {} as unknown as Port;',
            '',
          ].join('\n'),
        )
        .filter((id) => id === rule).length,
      9,
    );
  });

  it('accepts other id shapes, derived dates, the test doubles and the UUIDv7 generator on them', () => {
    assert.deepEqual(
      harness.reported(
        UTIL,
        [
          "const invalid = 'not-a-uuid';",
          "const v4 = '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f';",
          'const clock = new FixedClock();',
          'const later = new Date(clock.now().getTime() + 1_000);',
          'const id = new SequentialIdGenerator().next();',
          'const ids = new UuidV7IdGenerator(clock, new SequentialRandomSource());',
          '',
        ].join('\n'),
      ),
      [],
    );
  });

  it('lets a server harness, an end-to-end flow and the specs of the real sources run on real time, and leaves the code outside the tests alone', () => {
    const code = 'const now = new Date();\nconst clock = new SystemClock();\n';
    for (const file of [
      'backend/libs/platform/persistence/src/__tests__/utils/servers/sharded-test-database.ts',
      'backend/e2e/platform-flow/src/__tests__/platform-flow.e2e.spec.ts',
      'backend/libs/platform/kernel/src/time/__tests__/system-clock.spec.ts',
      'backend/libs/platform/kernel/src/time/system-clock.ts',
    ]) {
      assert.deepEqual(harness.reported(file, code), [], file);
    }
  });
});

describe('guards/no-node-env-read', () => {
  const HTTP =
    'backend/libs/platform/http/src/nest/contract-output.interceptor.ts';

  it('rejects a read of NODE_ENV by name or by key outside the config library', () => {
    assert.deepEqual(
      harness.reported(
        HTTP,
        "const a = process.env.NODE_ENV;\nconst b = process.env['NODE_ENV'];\nconst c = settings.NODE_ENV;\n",
      ),
      Array(3).fill('guards/no-node-env-read'),
    );
  });

  it('rejects a read of NODE_ENV by destructuring or by a template key', () => {
    assert.deepEqual(
      harness.reported(
        HTTP,
        'const { NODE_ENV } = process.env;\nconst { NODE_ENV: mode } = process.env;\nconst { ["NODE_ENV"]: other } = process.env;\nconst d = process.env[`NODE_ENV`];\n',
      ),
      Array(4).fill('guards/no-node-env-read'),
    );
  });

  it('accepts a template key with expressions and another destructured name', () => {
    assert.deepEqual(
      harness.reported(
        HTTP,
        'const { DEPLOY_ENVIRONMENT } = process.env;\nconst e = process.env[`${name}`];\n',
      ),
      [],
    );
  });

  it('accepts NODE_ENV as a key of an environment object', () => {
    assert.deepEqual(
      harness.reported(SPEC, "const env = { NODE_ENV: 'production' };\n"),
      [],
    );
  });

  it('accepts a read inside the config library', () => {
    assert.deepEqual(
      harness.reported(
        'backend/libs/platform/config/src/sections/service.config.ts',
        'const a = settings.NODE_ENV;\n',
      ),
      [],
    );
  });
});

describe('guards/no-bare-interval', () => {
  const CONNECTION =
    'backend/libs/platform/realtime/src/session/realtime-connection.ts';

  it('rejects setInterval in a library, called by name, through globalThis or a timers import', () => {
    assert.deepEqual(
      harness.reported(
        CONNECTION,
        "setInterval(beat, 10);\nglobalThis.setInterval(beat, 10);\nimport timers from 'node:timers';\ntimers.setInterval(beat, 10);\nconst every = setInterval;\n",
      ),
      Array(4).fill('guards/no-bare-interval'),
    );
  });

  it('rejects setInterval in the tests and test utilities of a library', () => {
    assert.deepEqual(harness.reported(SPEC, 'setInterval(poll, 10);\n'), [
      'guards/no-bare-interval',
    ]);
  });

  it('accepts setInterval inside TimerScheduler and in an app', () => {
    assert.deepEqual(
      [
        ...harness.reported(
          'backend/libs/platform/primitives/src/waiting/timer-scheduler.ts',
          'setInterval(fire, 10);\n',
        ),
        ...harness.reported(CORE, 'setInterval(tick, 10);\n'),
      ],
      [],
    );
  });

  it('accepts a method of the same name on an object that is not a timer source', () => {
    assert.deepEqual(
      harness.reported(CONNECTION, 'schedule.setInterval(10);\n'),
      [],
    );
  });
});

describe('billing amount columns', () => {
  const reported = (code) =>
    new Linter({ configType: 'flat' })
      .verify(
        code,
        [
          {
            files: ['**/*.ts'],
            languageOptions: { parser: tsParser },
            rules: { 'no-restricted-syntax': ['error', amountColumnRule] },
          },
        ],
        { filename: join(process.cwd(), 'mapper.ts') },
      )
      .map((message) => message.ruleId);

  it('rejects Number() on a *Minor column and accepts Money.minorUnitsOf', () => {
    assert.deepEqual(reported('const a = Number(row.prorationMinor);\n'), [
      'no-restricted-syntax',
    ]);
    assert.deepEqual(
      reported('const a = Money.minorUnitsOf(row.prorationMinor);\n'),
      [],
    );
    assert.deepEqual(reported('const a = Number(quota.limit);\n'), []);
  });
});

describe('guards/no-local-duration', () => {
  const JOB = 'backend/apps/tasks/src/modules/tasks/application/purge.job.ts';

  it('rejects a duration constant declared outside the kernel, as a class field or a module constant', () => {
    assert.deepEqual(
      harness.reported(
        JOB,
        'const DAY_MS = 24 * 60 * 60_000;\nexport class Purge {\n  private static readonly SECOND_MS = 1000;\n}\n',
      ),
      Array(2).fill('guards/no-local-duration'),
    );
  });

  it('rejects the literal of an hour or a day outside the tests', () => {
    assert.deepEqual(
      harness.reported(
        JOB,
        'export class Purge {\n  readonly everyMs = 3_600_000;\n  readonly keepMs = 86_400_000;\n}\n',
      ),
      Array(2).fill('guards/no-local-duration'),
    );
    assert.deepEqual(
      harness.reported(
        'backend/apps/tasks/src/modules/tasks/application/__tests__/purge.job.spec.ts',
        'const keepMs = 86_400_000;\n',
      ),
      [],
    );
  });

  it('accepts the kernel DurationMs and the kernel itself', () => {
    assert.deepEqual(
      harness.reported(
        JOB,
        "import { DurationMs } from '@platform/kernel';\nconst retention = 30 * DurationMs.Day;\n",
      ),
      [],
    );
    assert.deepEqual(
      harness.reported(
        'backend/libs/platform/kernel/src/time/duration-ms.ts',
        'const DAY_MS = 86_400_000;\n',
      ),
      [],
    );
  });
});

describe('guards/no-shard-scope', () => {
  const USE_CASE =
    'backend/apps/tasks/src/modules/tasks/application/close-task.use-case.ts';

  it('rejects a shard scope, its opener and the tenant context in a service', () => {
    assert.deepEqual(
      harness.reported(
        USE_CASE,
        "import { ShardScopes, ShardScope } from '@platform/persistence';\nimport { TenantContext } from '@platform/observability';\nexport class CloseTask {\n  constructor(private readonly shard: ShardScopes) {}\n  run(id: string) {\n    return this.shard.inTenantShard(id, () => this.shard.inUserShard(id, () => id));\n  }\n}\n",
      ),
      Array(6).fill('guards/no-shard-scope'),
    );
  });

  it('reports an aliased import once, by the name it imports', () => {
    assert.deepEqual(
      harness.reported(
        USE_CASE,
        "import { ShardScopes as Scopes } from '@platform/persistence';\n",
      ),
      ['guards/no-shard-scope'],
    );
  });

  it('accepts the platform libraries, the saga engine, the tests and the repository pins', () => {
    const code =
      "import { ShardScope } from '@platform/persistence';\nexport const scope: ShardScope | undefined = undefined;\n";
    assert.deepEqual(
      harness.reported(
        'backend/libs/platform/persistence/src/shard-resolver.ts',
        code,
      ),
      [],
    );
    assert.deepEqual(
      harness.reported(
        'backend/apps/sagas/src/modules/sagas/application/saga-manager.ts',
        "import { TenantContext } from '@platform/observability';\n",
      ),
      [],
    );
    assert.deepEqual(
      harness.reported(
        'backend/apps/tasks/src/modules/tasks/application/__tests__/close-task.use-case.spec.ts',
        code,
      ),
      [],
    );
    assert.deepEqual(
      harness.reported(
        USE_CASE,
        'export class CloseTask {\n  run(id: string) {\n    return this.tasks.forTenant(id).close(id);\n  }\n}\n',
      ),
      [],
    );
  });
});

describe('guards/relative-import-ts-extension', () => {
  const FILE =
    'backend/apps/tasks/src/modules/tasks/application/create-task.use-case.ts';

  it('rejects a relative import ending in .js or with no extension', () => {
    assert.deepEqual(
      harness.reported(
        FILE,
        "import { Task } from '../domain/task.js';\nimport { TaskRepository } from '../ports/task.repository';\nexport * from './view.js';\nconst lazy = import('./lazy.js');\n",
      ),
      [
        'guards/relative-import-ts-extension',
        'guards/relative-import-ts-extension',
        'guards/relative-import-ts-extension',
        'guards/relative-import-ts-extension',
      ],
    );
  });

  it('rejects require and jest.mock with a relative path without .ts', () => {
    assert.deepEqual(
      harness.reported(
        'backend/apps/tasks/src/modules/tasks/application/__tests__/x.spec.ts',
        "const helper = require('./helper.js');\njest.requireActual('./real');\n",
      ),
      [
        'guards/relative-import-ts-extension',
        'guards/relative-import-ts-extension',
      ],
    );
  });

  it('accepts relative imports that name the .ts file and package imports', () => {
    assert.deepEqual(
      harness.reported(
        FILE,
        "import { Task } from '../domain/task.ts';\nimport { z } from 'zod';\nimport { Clock } from '@platform/kernel';\nexport type { View } from './view.ts';\n",
      ),
      [],
    );
  });
});

describe('guards/no-undefined-absence', () => {
  const RULE = 'guards/no-undefined-absence';

  it('rejects | undefined in a return type, a promised return and a property, and return undefined', () => {
    assert.deepEqual(
      harness.reported(
        CORE,
        [
          'export interface Found { readonly owner: string | undefined }',
          'export class Finder {',
          '  last: Date | undefined;',
          '  find(id: string): string | undefined { if (id) return undefined; return id; }',
          '  async load(): Promise<Found | undefined> { return null as never; }',
          '}',
        ].join('\n'),
      ),
      [RULE, RULE, RULE, RULE, RULE],
    );
  });

  it('accepts null, optional inputs, parameters, variables, type aliases and callbacks of a property', () => {
    assert.deepEqual(
      harness.reported(
        CORE,
        [
          'export type Maybe = string | undefined;',
          'export interface Options { readonly limit?: number; readonly onEnd: (error: Error | undefined) => void }',
          'export class Finder {',
          '  find(id: string | undefined): string | null { const seen: string | undefined = id; return seen ?? null; }',
          '  stop(): void { return; }',
          '}',
        ].join('\n'),
      ),
      [],
    );
  });

  it('rejects an indexed element returned as is where null marks absence', () => {
    assert.deepEqual(
      harness.reported(
        CORE,
        [
          'export class Rows {',
          '  constructor(private readonly rows: string[]) {}',
          '  first(): string | null { return this.rows[0]; }',
          '  async only(): Promise<string | null> { const [row] = this.rows; return row; }',
          '  async read(): Promise<string | null> { return this.run(async () => (await this.all())[0]); }',
          '  async all(): Promise<string[]> { return this.rows; }',
          '  async run<T>(work: () => Promise<T>): Promise<T> { return work(); }',
          '}',
        ].join('\n'),
      ),
      [RULE, RULE, RULE],
    );
  });

  it('accepts an indexed element with ?? null, and indexing where null does not mark absence', () => {
    assert.deepEqual(
      harness.reported(
        CORE,
        [
          'export class Rows {',
          '  constructor(private readonly rows: string[]) {}',
          '  first(): string | null { return this.rows[0] ?? null; }',
          '  async only(): Promise<string | null> { const [row] = this.rows; return row ?? null; }',
          '  at(index: number): string { return this.rows[index] as string; }',
          '  firsts(): (string | null)[] { return this.rows.map((row) => row.split(",")[0] ?? null); }',
          '  names(): string | null { const parts = this.rows.map((row) => row[0]); return parts.join() || null; }',
          '}',
        ].join('\n'),
      ),
      [],
    );
  });

  it('does not check the tests', () => {
    assert.deepEqual(
      harness.reported(
        SPEC,
        'export function f(): string | undefined { return undefined; }',
      ),
      [],
    );
  });
});

describe('guards/no-manual-routing', () => {
  const rule = 'guards/no-manual-routing';
  const ADAPTER =
    'backend/apps/billing/src/modules/plans/adapters/typeorm-plan-catalog.ts';

  it('rejects a ring, a router, the shard connections and a query runner in a service', () => {
    assert.deepEqual(
      harness
        .reported(
          ADAPTER,
          [
            "import { ConsistentHashRing } from '@platform/sharding';",
            "import { ShardDataSources, ShardResolver } from '@platform/persistence';",
            'export class Plans {',
            '  constructor(private readonly shards: ShardDataSources, private readonly resolver: ShardResolver) {}',
            '  ring = new ConsistentHashRing();',
            "  read(source: { createQueryRunner(mode: string): unknown }) { return source.createQueryRunner('master'); }",
            '}',
            '',
          ].join('\n'),
        )
        .filter((id) => id === rule).length,
      8,
    );
  });

  it('accepts the platform libraries, the Nest modules and the tests', () => {
    const code =
      "import { ShardDataSources } from '@platform/persistence';\nexport const kind: ShardDataSources | null = null;\n";
    for (const file of [
      'backend/libs/platform/persistence/src/keyed-database-set.ts',
      'backend/apps/sagas/src/modules/sagas/saga-engine.module.ts',
      'backend/apps/sagas/src/modules/sagas/adapters/__tests__/utils/saga-test-database.ts',
    ]) {
      assert.ok(!harness.reported(file, code).includes(rule), file);
    }
  });
});
