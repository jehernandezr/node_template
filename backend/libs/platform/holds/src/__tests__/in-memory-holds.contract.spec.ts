import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryUnitClaims } from '../in-memory-unit-claims.ts';
import { InMemoryUnitLocks } from '../in-memory-unit-locks.ts';
import { runUnitClaimsContract, runUnitLocksContract } from './utils/index.ts';

runUnitLocksContract('InMemoryUnitLocks', () => {
  const clock = new FixedClock();
  return {
    locks: new InMemoryUnitLocks(clock),
    elapse: async (ms) => clock.advance(ms),
  };
});

runUnitClaimsContract('InMemoryUnitClaims', () => new InMemoryUnitClaims());
