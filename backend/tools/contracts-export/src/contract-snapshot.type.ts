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

/** A subscription of a queue to a topic. */
export interface TopologySubscription {
  /** Topic it subscribes to. */
  readonly topic: string;
  /** Event types it lets through; empty lets every event of the topic through. */
  readonly filterTypes: readonly string[];
}

/** A queue of `topology.json` with what reaches it. */
export interface TopologyQueue {
  /** Name the violations report, as `topology.json` writes it. */
  readonly name: string;
  /** Service that consumes it. */
  readonly consumer: string;
  /** Services that send any of its commands. */
  readonly producers: readonly string[];
  /** Its subscriptions to topics. */
  readonly subscriptions: readonly TopologySubscription[];
}

/** Where a command type is routed and who sends it. */
export interface CommandRoute {
  /** Queue it is routed to. */
  readonly queue: string;
  /** Services that send this command; null when the topology predates per-command producers. */
  readonly producers: readonly string[] | null;
}

/** The contracts and the topology of one version of the repository. */
export interface ContractSnapshot {
  /** One entry per service with an exported contract. */
  readonly contracts: readonly ContractVersions[];
  /** Queues of `topology.json`. */
  readonly queues: readonly TopologyQueue[];
  /** The route of each command type. */
  readonly commandRoutes: ReadonlyMap<string, CommandRoute>;
  /** The topic each event type is published to. */
  readonly eventTopics: ReadonlyMap<string, string>;
}
