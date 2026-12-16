import { PlatformErrorCode } from '@contracts/platform';
import { ActorType } from '@platform/observability';
import { FixedClock } from '@platform/kernel/test-utils';
import { FakeCustomerGrantSource } from '../../__tests__/utils/fake-customer-grant-source.ts';
import type { CustomerActor } from '../../actor/actor.ts';
import { CachedCustomerAccessResolver } from '../cached-customer-access-resolver.ts';
import { EmptyCustomerGrantSource } from '../empty-customer-grant-source.ts';

const START = new FixedClock().now();

describe('CachedCustomerAccessResolver', () => {
  let source: FakeCustomerGrantSource;
  let clock: FixedClock;
  let resolver: CachedCustomerAccessResolver;

  beforeEach(() => {
    source = new FakeCustomerGrantSource();
    clock = new FixedClock(START);
    resolver = new CachedCustomerAccessResolver(source, clock, {
      ttlMs: 5000,
      maxEntries: 100,
    });
    source.set('bakery', 'carla', ['orders:place']);
  });

  it('reads the permissions from the source once within the ttl', async () => {
    await resolver.resolve('bakery', 'carla');
    const grant = await resolver.resolve('bakery', 'carla');

    expect(grant).toEqual({ permissions: ['orders:place'] });
    expect(source.fetchCount).toBe(1);
  });

  it('reads the source again once the ttl has passed, so a change reaches the customer', async () => {
    await resolver.resolve('bakery', 'carla');
    source.set('bakery', 'carla', []);
    clock.advance(5001);

    expect(await resolver.resolve('bakery', 'carla')).toEqual({
      permissions: [],
    });
  });

  it('keeps each business and customer apart', async () => {
    expect(await resolver.resolve('florist', 'carla')).toEqual({
      permissions: [],
    });
  });

  it('answers with the last grant when the source fails after the ttl', async () => {
    await resolver.resolve('bakery', 'carla');
    source.failure = new Error('identity down');
    clock.advance(5001);

    expect(await resolver.resolve('bakery', 'carla')).toEqual({
      permissions: ['orders:place'],
    });
  });

  it('reports the state as unavailable when the source fails with nothing read before', async () => {
    source.failure = new Error('identity down');

    await expect(resolver.resolve('bakery', 'carla')).rejects.toMatchObject({
      code: PlatformErrorCode.DependencyUnavailable,
    });
  });

  it('tells whether the customer of the request has a permission', async () => {
    const actor = {
      kind: ActorType.Customer,
      customerId: 'carla',
      tenantId: 'bakery',
    } as CustomerActor;

    await expect(resolver.has(actor, 'orders:place')).resolves.toBe(true);
    await expect(resolver.has(actor, 'orders:refund')).resolves.toBe(false);
  });

  it('gives no permissions with the source of a service that names none', async () => {
    const empty = new CachedCustomerAccessResolver(
      new EmptyCustomerGrantSource(),
      clock,
      { ttlMs: 5000, maxEntries: 100 },
    );

    expect(await empty.resolve('bakery', 'carla')).toEqual({
      permissions: [],
    });
  });
});
