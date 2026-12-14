import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { Clock } from '@platform/kernel';
import { RpcOutcomeKind, FailureClassifier } from '@platform/primitives';
import { InMemoryProcessedRpcStore } from '../../__tests__/utils/index.ts';
import { InternalRouter } from '../../server/internal-router.ts';
import { InternalApiModule } from '../internal-api.module.ts';
import { InternalTransportKind } from '../internal-transport-kind.enum.ts';
import { E2eCalls } from './utils/e2e-rpcs.ts';
import { FailoverHandlers } from './utils/failover-handlers.ts';
import { InternalApiPlatformTestingModule } from './utils/internal-api-platform-testing.module.ts';
import { SqlStateFailureRule } from './utils/sql-state-failure-rule.ts';

async function greetDuringFailover(
  failures: FailureClassifier,
): Promise<unknown> {
  const ref = await Test.createTestingModule({
    imports: [
      InternalApiPlatformTestingModule,
      InternalApiModule.forRoot({
        transport: InternalTransportKind.InProcess,
        processedStore: InMemoryProcessedRpcStore,
        rpcs: [E2eCalls.Greet],
      }),
    ],
    providers: [FailoverHandlers],
  })
    .overrideProvider(FailureClassifier)
    .useValue(failures)
    .compile();
  await ref.init();
  try {
    return await ref.get(InternalRouter).handle(
      E2eCalls.Greet.id,
      { name: 'Ana' },
      {
        idempotencyKey: 'failover-1',
        deadline: ref.get(Clock).now().getTime() + 5_000,
      },
    );
  } finally {
    await ref.close();
  }
}

describe('InternalApiModule failure classification', () => {
  it('answers a handler that lost its database connection as a transient failure with the classifier of the service', async () => {
    await expect(
      greetDuringFailover(
        new FailureClassifier([
          new SqlStateFailureRule(new Set([FailoverHandlers.ADMIN_SHUTDOWN])),
        ]),
      ),
    ).resolves.toMatchObject({ kind: RpcOutcomeKind.TransientFailure });
  });

  it('answers the same failure as a protocol violation with a classifier that lacks the database rules', async () => {
    await expect(
      greetDuringFailover(new FailureClassifier()),
    ).resolves.toMatchObject({
      kind: RpcOutcomeKind.ProtocolViolation,
    });
  });
});
