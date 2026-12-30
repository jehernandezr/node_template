import { Entity } from './entity.ts';
import type { Id } from './ids/id.ts';

/** Fact that happened in the domain, emitted by an aggregate. */
export interface DomainEvent<TType extends string = string> {
  id: Id;
  /** Event name, for example `identity.user.registered`. Each aggregate defines an enum. */
  type: TType;
  occurredAt: Date;
  aggregateId: string;
  payload: Readonly<Record<string, unknown>>;
}

/** Aggregate root: accumulates domain events until they are collected. */
export abstract class AggregateRoot<
  TId extends Id = Id,
  TEvent extends DomainEvent = DomainEvent,
> extends Entity<TId> {
  private domainEvents: TEvent[] = [];

  /** Records a domain event produced by the aggregate. */
  protected addDomainEvent(event: TEvent): void {
    this.domainEvents.push(event);
  }

  /**
   * Returns the pending events and empties the list.
   * @returns The events.
   */
  pullDomainEvents(): TEvent[] {
    const events = this.domainEvents;
    this.domainEvents = [];
    return events;
  }
}
