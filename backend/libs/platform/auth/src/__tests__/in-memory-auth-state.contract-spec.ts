import { InMemoryAuthState } from './utils/in-memory-auth-state.ts';
import { runAuthStateContract } from './utils/auth-state-contract.ts';

runAuthStateContract('InMemoryAuthState', () => {
  const state = new InMemoryAuthState();
  return { reader: state, writer: state, feed: state };
});
