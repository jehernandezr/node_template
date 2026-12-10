import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  runIdempotencyStoreContract,
  type ContractOrder,
} from '@platform/primitives/test-utils';
import { InMemoryProcessedCallStore } from './utils/index.ts';

describe('InMemoryProcessedCallStore contract', () => {
  runIdempotencyStoreContract(() => {
    const clock = new FixedClock(new Date('2026-11-12T10:00:00.000Z'));
    const store = new InMemoryProcessedCallStore<ContractOrder>(
      clock,
      new SequentialIdGenerator(),
    );
    return Promise.resolve({ store, clock });
  });
});
