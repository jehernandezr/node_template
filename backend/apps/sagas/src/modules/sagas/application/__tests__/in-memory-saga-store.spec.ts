import { InMemorySagaStore } from '../../__tests__/utils/in-memory-saga-store.ts';
import { runSagaStoreContract } from '../../__tests__/utils/saga-store-contract.ts';

runSagaStoreContract('InMemorySagaStore', async () => {
  let store = new InMemorySagaStore();
  return {
    get store() {
      return store;
    },
    within: (body) => body(),
    reset: async () => {
      store = new InMemorySagaStore();
    },
  };
});
