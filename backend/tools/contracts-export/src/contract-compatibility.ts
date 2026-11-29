import type {
  ContractSnapshot,
  TopologyQueue,
} from './contract-snapshot.type.js';

/**
 * Services deploy in any order, so a version leaves a contract only once nothing uses it: an event type that a queue
 * still subscribes to, or a command type whose queue still has producers, in the base topology or in the new one, stays.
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
    const queues = [...base.queues, ...head.queues];
    return base.contracts.flatMap((contract) => [
      ...contract.events
        .filter((type) => !kept.has(type))
        .flatMap((type) =>
          this.unique(
            queues.filter((queue) => queue.filterTypes.includes(type)),
          ).map(
            (queue) =>
              `${contract.service} removes event ${type}, which queue ${queue.name} of ${queue.consumer} still subscribes to`,
          ),
        ),
      ...contract.commands
        .filter((type) => !kept.has(type))
        .flatMap((type) => {
          const target =
            base.commandQueues.get(type) ?? head.commandQueues.get(type);
          return this.unique(
            queues.filter(
              (queue) => queue.name === target && queue.producers.length > 0,
            ),
          ).map(
            (queue) =>
              `${contract.service} removes command ${type}, which ${[...new Set(queue.producers)].join(', ')} still send to queue ${queue.name}`,
          );
        }),
    ]);
  }

  private unique(queues: readonly TopologyQueue[]): TopologyQueue[] {
    const byName = new Map<string, TopologyQueue>();
    for (const queue of queues) {
      const known = byName.get(queue.name);
      byName.set(queue.name, {
        ...queue,
        producers: [...(known?.producers ?? []), ...queue.producers],
      });
    }
    return [...byName.values()];
  }
}
