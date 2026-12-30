import { AggregateRoot } from '../aggregate-root.ts';
import type { DomainEvent } from '../aggregate-root.ts';
import type { Id } from '../ids/id.ts';
import { FixedClock } from './utils/doubles/fixed-clock.ts';
import { SequentialIdGenerator } from './utils/doubles/sequential-id-generator.ts';

class Order extends AggregateRoot {
  constructor(id: Id) {
    super(id);
  }

  place(eventId: Id): void {
    this.addDomainEvent({
      id: eventId,
      type: 'sales.order.placed',
      occurredAt: new FixedClock().now(),
      aggregateId: this.id.toString(),
      payload: { total: 10 },
    });
  }
}

enum ShopEventType {
  Placed = 'sales.order.placed',
}

class TypedOrder extends AggregateRoot<Id, DomainEvent<ShopEventType>> {
  constructor(id: Id) {
    super(id);
  }

  place(eventId: Id): void {
    this.addDomainEvent({
      id: eventId,
      type: ShopEventType.Placed,
      occurredAt: new FixedClock().now(),
      aggregateId: this.id.toString(),
      payload: {},
    });
  }
}

describe('AggregateRoot', () => {
  it('pins the event type to an enum', () => {
    const ids = new SequentialIdGenerator();
    const order = new TypedOrder(ids.next());
    order.place(ids.next());
    const [event] = order.pullDomainEvents();
    expect(event?.type).toBe(ShopEventType.Placed);
  });

  const ids = new SequentialIdGenerator();

  it('returns recorded events in order and clears them on pull', () => {
    const order = new Order(ids.next());
    order.place(ids.next());
    order.place(ids.next());

    const first: DomainEvent[] = order.pullDomainEvents();
    expect(first).toHaveLength(2);
    expect(first[0]?.type).toBe('sales.order.placed');
    expect(first[0]?.aggregateId).toBe(order.id.toString());
    expect(order.pullDomainEvents()).toEqual([]);
  });

  it('starts with no events', () => {
    expect(new Order(ids.next()).pullDomainEvents()).toEqual([]);
  });
});
