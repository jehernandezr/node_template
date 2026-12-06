import { InMemoryUsageCounterStore } from '../in-memory-usage-counter-store.ts';
import { runUsageCounterStoreContract } from './utils/index.ts';

runUsageCounterStoreContract(
  'InMemoryUsageCounterStore',
  () => new InMemoryUsageCounterStore(),
);
