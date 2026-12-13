import { InMemoryTransactionManager } from '@platform/kernel/test-utils';
import 'reflect-metadata';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TransactionManager } from '@platform/kernel';
import { RpcOutcome } from '@platform/primitives';
import { InternalClient } from '../../client/internal-client.ts';
import { InMemoryProcessedRpcStore } from '../../__tests__/utils/index.ts';
import { HandlerUnitOfWork } from '../handler-unit-of-work.enum.ts';
import { InternalApiModule } from '../internal-api.module.ts';
import { InternalTransportKind } from '../internal-transport-kind.enum.ts';
import { InternalApiPlatformTestingModule } from './utils/internal-api-platform-testing.module.ts';
import { E2eCalls } from './utils/e2e-rpcs.ts';
import { GreeterHandlers } from './utils/greeter-handlers.ts';

const transactions = new InMemoryTransactionManager();

/** The service provides its `TransactionManager`, like `PersistenceModule`. */
@Global()
@Module({
  providers: [{ provide: TransactionManager, useValue: transactions }],
  exports: [TransactionManager],
})
class RecordingTransactionsModule {}

async function greetWith(unitOfWork?: HandlerUnitOfWork): Promise<unknown> {
  const ref = await Test.createTestingModule({
    imports: [
      InternalApiPlatformTestingModule,
      RecordingTransactionsModule,
      InternalApiModule.forRoot({
        transport: InternalTransportKind.InProcess,
        processedStore: InMemoryProcessedRpcStore,
        rpcs: [E2eCalls.Greet],
        ...(unitOfWork === undefined ? {} : { unitOfWork }),
      }),
    ],
    providers: [GreeterHandlers],
  }).compile();
  await ref.init();
  try {
    return await ref
      .get(InternalClient)
      .call(E2eCalls.Greet, { name: 'Ana' }, { idempotencyKey: 'k-1' });
  } finally {
    await ref.close();
  }
}

describe('InternalApiModule unit of work', () => {
  beforeEach(() => {
    transactions.commits = 0;
  });

  it('runs the handler and the stored result in one transaction by default', async () => {
    const outcome = await greetWith();

    expect(outcome).toEqual(RpcOutcome.success({ greeting: 'Hello Ana' }));
    expect(transactions.commits).toBe(1);
  });

  it('lets the handler open its own transactions with HandlerUnitOfWork.Handler', async () => {
    const outcome = await greetWith(HandlerUnitOfWork.Handler);

    expect(outcome).toEqual(RpcOutcome.success({ greeting: 'Hello Ana' }));
    expect(transactions.commits).toBe(0);
  });
});
