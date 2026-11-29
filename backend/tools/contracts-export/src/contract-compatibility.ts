import type {
  CommandRoute,
  ContractSnapshot,
  TopologyQueue,
} from './contract-snapshot.type.js';

/**
 * Services deploy in any order, so a version leaves a contract only once nothing uses it: an event type that a queue
 * still subscribes to, by name or through a subscription without a filter to its topic, or a command type that a
 * service still sends, in the base topology or in the new one, stays. A topology without per-command producers falls
 * back to the producers of the command's queue.
 * Operation versions are not checked: the topology names the services each service calls, not the operations.
 */
export class ContractCompatibility {
  /**
   * Compares the contracts of the base with the new ones.
   * @param base Contracts and topology of the deployed version.
   * @param head Contracts and topology of the change.
   * @returns One line per removed version still in use; empty when every removal is safe.
   */
  check(base: ContractSnapshot, head: ContractSnapshot): string[] {
    const kept = new Set(
      head.contracts.flatMap((contract) => [
        ...contract.events,
        ...contract.commands,
        ...contract.operations,
      ]),
    );
    const queues = this.unique([...base.queues, ...head.queues]);
    return base.contracts.flatMap((contract) => [
      ...contract.events
        .filter((type) => !kept.has(type))
        .flatMap((type) =>
          this.consumersOf(type, queues, base, head).map(
            (queue) =>
              `${contract.service} removes event ${type}, which queue ${queue.name} of ${queue.consumer} still subscribes to`,
          ),
        ),
      ...contract.commands
        .filter((type) => !kept.has(type))
        .flatMap((type) => {
          const routes = [
            base.commandRoutes.get(type),
            head.commandRoutes.get(type),
          ].filter((route): route is CommandRoute => route !== undefined);
          const target = routes[0]?.queue;
          const senders = [
            ...new Set(
              routes.flatMap(
                (route) =>
                  route.producers ??
                  queues.find((queue) => queue.name === route.queue)
                    ?.producers ??
                  [],
              ),
            ),
          ];
          return target === undefined || senders.length === 0
            ? []
            : [
                `${contract.service} removes command ${type}, which ${senders.join(', ')} still send to queue ${target}`,
              ];
        }),
    ]);
  }

  private consumersOf(
    type: string,
    queues: readonly TopologyQueue[],
    base: ContractSnapshot,
    head: ContractSnapshot,
  ): TopologyQueue[] {
    const topics = new Set(
      [base.eventTopics.get(type), head.eventTopics.get(type)].filter(
        (topic): topic is string => topic !== undefined,
      ),
    );
    return queues.filter((queue) =>
      queue.subscriptions.some((subscription) =>
        subscription.filterTypes.length === 0
          ? topics.has(subscription.topic)
          : subscription.filterTypes.includes(type),
      ),
    );
  }

  private unique(queues: readonly TopologyQueue[]): TopologyQueue[] {
    const byName = new Map<string, TopologyQueue>();
    for (const queue of queues) {
      const known = byName.get(queue.name);
      byName.set(queue.name, {
        ...queue,
        producers: [...(known?.producers ?? []), ...queue.producers],
        subscriptions: [
          ...(known?.subscriptions ?? []),
          ...queue.subscriptions,
        ],
      });
    }
    return [...byName.values()];
  }
}
