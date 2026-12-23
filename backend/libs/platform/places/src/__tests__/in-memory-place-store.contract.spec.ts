import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { InMemoryPlaceStore } from '../in-memory-place-store.ts';
import { runPlaceStoreContract } from './utils/index.ts';

runPlaceStoreContract('InMemoryPlaceStore', () => {
  const ids = new SequentialIdGenerator();
  return {
    store: new InMemoryPlaceStore(),
    nextId: () => ids.next().toString(),
  };
});
