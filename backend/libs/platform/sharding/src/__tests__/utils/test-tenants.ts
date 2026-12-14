import { SequentialIdGenerator } from '@platform/kernel/test-utils';

/** Valid, distinct UUIDv7 tenant ids for the tests. */
export class TestTenants {
  /** The generator the tenant and move ids come from, so a move never shares an id with a tenant. */
  static readonly ids = new SequentialIdGenerator();
  static readonly One = TestTenants.ids.next().toString();
  static readonly Two = TestTenants.ids.next().toString();
  static readonly Three = TestTenants.ids.next().toString();
}

/** Valid, distinct UUIDv7 move ids for the tests. */
export class TestMoves {
  static readonly One = TestTenants.ids.next().toString();
  static readonly Two = TestTenants.ids.next().toString();
}
