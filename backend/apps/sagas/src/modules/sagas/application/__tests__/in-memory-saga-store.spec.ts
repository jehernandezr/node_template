import { InMemorySagaStore } from '../../__tests__/utils/stores/in-memory-saga-store.ts';
import { runSagaStoreContract } from '../../__tests__/utils/stores/saga-store-contract.ts';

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
