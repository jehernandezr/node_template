/** The versioned messages and operations one service's `contract.json` declares. */
export interface ContractVersions {
  /** Service that owns the contract. */
  readonly service: string;
  /** Event types, such as `tasks.task.created.v1`. */
  readonly events: readonly string[];
  /** Command types, such as `billing.usage.record.v1`. */
  readonly commands: readonly string[];
  /** Internal operation ids, such as `tasks.user-data.erase.v1`. */
  readonly operations: readonly string[];
}

/** A queue of `topology.json` with what reaches it. */
export interface TopologyQueue {
  /** Name the violations report, as `topology.json` writes it. */
  readonly name: string;
  /** Service that consumes it. */
  readonly consumer: string;
  /** Services that send its commands. */
  readonly producers: readonly string[];
  /** Event types its subscriptions let through. */
  readonly filterTypes: readonly string[];
}

/** The contracts and the topology of one version of the repository. */
export interface ContractSnapshot {
  /** One entry per service with an exported contract. */
  readonly contracts: readonly ContractVersions[];
  /** Queues of `topology.json`. */
  readonly queues: readonly TopologyQueue[];
  /** The queue each command type is routed to. */
  readonly commandQueues: ReadonlyMap<string, string>;
}
