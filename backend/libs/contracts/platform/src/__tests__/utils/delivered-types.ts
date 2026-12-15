import type { QueueDefinition } from '../../kit/define-messaging.ts';

/** Message types a queue receives: its commands and the subscribed events. */
export function deliveredTypes(queue: QueueDefinition): string[] {
  const types = queue.commands.map((c) => c.type);
  for (const subscription of queue.subscriptions) {
    const events =
      subscription.events.length > 0
        ? subscription.events
        : subscription.topic.events;
    types.push(...events.map((e) => e.type));
  }
  return types;
}
