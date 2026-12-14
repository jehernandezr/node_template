import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  runIdempotencyStoreContract,
  type ContractOrder,
} from '@platform/primitives/test-utils';
import { InMemoryProcessedRpcStore } from './utils/index.ts';

describe('InMemoryProcessedRpcStore contract', () => {
  runIdempotencyStoreContract(() => {
    const clock = new FixedClock();
    const store = new InMemoryProcessedRpcStore<ContractOrder>(
      clock,
      new SequentialIdGenerator(),
    );
    return Promise.resolve({ store, clock });
  });
});
