import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { EnvelopeFactory, OutboxStatus } from '@platform/messaging';
import { InMemoryOutboxStore } from '@platform/messaging/test-utils';
import { FakeSmokeOrderRepository } from '../../__tests__/utils/fake-smoke-order-repository.ts';
import { RegisterSmokeOrder } from '../register-smoke-order.ts';
import { SmokeOrderCreated } from '../smoke-order-events.ts';
import { SmokeOrderStatus } from '../smoke-order-status.enum.ts';
import { SmokeService } from '../../smoke-service.enum.ts';

const testIds = new SequentialIdGenerator();

const TENANT = testIds.next().toString();

describe('RegisterSmokeOrder', () => {
  function setup() {
    const clock = new FixedClock();
    const ids = new SequentialIdGenerator();
    const transactions = new InMemoryTransactionManager();
    const outbox = new InMemoryOutboxStore({ clock, transactions });
    const orders = new FakeSmokeOrderRepository();
    const useCase = new RegisterSmokeOrder(
      transactions,
      orders,
      outbox,
      new EnvelopeFactory(clock, ids),
      ids,
      clock,
    );
    return { useCase, orders, outbox, clock };
  }

  it('stores the order and writes its event to the outbox in the same unit of work', async () => {
    const { useCase, orders, outbox, clock } = setup();

    const order = await useCase.execute({ tenantId: TENANT, customer: 'Ana' });

    expect(order.status).toBe(SmokeOrderStatus.Placed);
    expect(orders.rows.get(order.id)?.customer).toBe('Ana');
    const pending = await outbox.claimPending({
      now: new Date(clock.now().getTime() + 1_000),
      limit: 10,
      lease: { owner: 'test', token: 'token' },
      leaseMs: 30_000,
    });
    expect(pending).toHaveLength(1);
    expect(pending[0]?.status).toBe(OutboxStatus.Pending);
    expect(pending[0]?.envelope).toMatchObject({
      type: SmokeOrderCreated.type,
      source: SmokeService.Name,
      tenantid: TENANT,
      data: { orderId: order.id, customer: 'Ana' },
    });
  });

  it('leaves no outbox record when the order cannot be stored', async () => {
    const { useCase, orders, outbox, clock } = setup();
    orders.failNextSave = true;

    await expect(
      useCase.execute({ tenantId: TENANT, customer: 'Ana' }),
    ).rejects.toThrow('the row does not fit');

    const pending = await outbox.claimPending({
      now: new Date(clock.now().getTime() + 1_000),
      limit: 10,
      lease: { owner: 'test', token: 'token' },
      leaseMs: 30_000,
    });
    expect(pending).toHaveLength(0);
  });
});
