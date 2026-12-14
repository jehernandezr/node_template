import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { FakeSmokeOrderRepository } from '../../__tests__/utils/fake-smoke-order-repository.ts';
import { RecordingCacheAside } from '../../__tests__/utils/recording-cache-aside.ts';
import { SmokeOrder } from '../smoke-order.ts';
import { SmokeOrderCache } from '../smoke-order-cache.ts';
import { SmokeOrderStatus } from '../smoke-order-status.enum.ts';

const ids = new SequentialIdGenerator();

const TENANT = ids.next().toString();

describe('SmokeOrderCache', () => {
  it('loads the order through the cache aside and returns plain data', async () => {
    const orders = new FakeSmokeOrderRepository();
    orders.rows.set(
      'o-1',
      new SmokeOrder('o-1', 'Ana', SmokeOrderStatus.Placed, 1),
    );
    const cache = new SmokeOrderCache(new RecordingCacheAside(), orders);

    await expect(cache.read(TENANT, 'o-1')).resolves.toEqual({
      id: 'o-1',
      customer: 'Ana',
      status: SmokeOrderStatus.Placed,
    });
  });

  it('returns null for an unknown order', async () => {
    const cache = new SmokeOrderCache(
      new RecordingCacheAside(),
      new FakeSmokeOrderRepository(),
    );

    await expect(cache.read(TENANT, 'missing')).resolves.toBeNull();
  });

  it('invalidates the tenant namespace', async () => {
    const aside = new RecordingCacheAside();
    const cache = new SmokeOrderCache(aside, new FakeSmokeOrderRepository());

    await cache.invalidate(TENANT);

    expect(aside.invalidated).toEqual([[TENANT, 'orders']]);
  });
});
