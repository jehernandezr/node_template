import type {
  CommandRoute,
  ContractSnapshot,
  ContractVersions,
  TopologyQueue,
} from './contract-snapshot.type.js';
import {
  CONTRACT_EXPORT_FILE,
  CONTRACTS_DIR,
  EXPORT_DIR,
  TOPOLOGY_PATH,
} from './export-constants.js';
import type { SourceTree } from './source-tree.js';

interface ExportedContract {
  readonly service: string;
  readonly events?: readonly { readonly type: string }[];
  readonly commands?: readonly { readonly type: string }[];
  readonly operations?: readonly { readonly id: string }[];
}

interface ExportedTopology {
  readonly queues?: readonly {
    readonly name: string;
    readonly consumer: string;
    readonly producers?: readonly string[];
    readonly subscriptions?: readonly {
      readonly topic: string;
      readonly filterTypes?: readonly string[];
    }[];
  }[];
  readonly routes?: readonly {
    readonly type: string;
    readonly target: string;
    readonly targetKind: string;
    readonly producers?: readonly string[];
  }[];
}

/** Target kind of a route in `topology.json`. */
enum RouteTargetKind {
  Queue = 'queue',
  Topic = 'topic',
}

/** Reads the exported contracts and the topology of one version of the `backend/` tree. */
export class ContractSnapshotLoader {
  /**
   * Loads every `contract.json` under the contracts folder and `topology.json`.
   * @param tree Version of the tree to read.
   * @returns The snapshot; a service without an exported contract and a missing topology count as empty, and a
   *   command route without `producers` has null producers.
   */
  async load(tree: SourceTree): Promise<ContractSnapshot> {
    const services = await tree.listDirectories(CONTRACTS_DIR);
    const contracts = (
      await Promise.all(
        services.map((service) =>
          tree.read(
            `${CONTRACTS_DIR}/${service}/${EXPORT_DIR}/${CONTRACT_EXPORT_FILE}`,
          ),
        ),
      )
    )
      .filter((text): text is string => text !== null)
      .map((text) => this.versionsOf(JSON.parse(text) as ExportedContract));
    const topology = JSON.parse(
      (await tree.read(TOPOLOGY_PATH)) ?? '{}',
    ) as ExportedTopology;
    const routes = topology.routes ?? [];
    return {
      contracts,
      queues: (topology.queues ?? []).map((queue): TopologyQueue => ({
        name: queue.name,
        consumer: queue.consumer,
        producers: queue.producers ?? [],
        subscriptions: (queue.subscriptions ?? []).map((subscription) => ({
          topic: subscription.topic,
          filterTypes: subscription.filterTypes ?? [],
        })),
      })),
      commandRoutes: new Map(
        routes
          .filter((route) => route.targetKind === RouteTargetKind.Queue)
          .map((route): [string, CommandRoute] => [
            route.type,
            { queue: route.target, producers: route.producers ?? null },
          ]),
      ),
      eventTopics: new Map(
        routes
          .filter((route) => route.targetKind === RouteTargetKind.Topic)
          .map((route) => [route.type, route.target]),
      ),
    };
  }

  private versionsOf(contract: ExportedContract): ContractVersions {
    return {
      service: contract.service,
      events: (contract.events ?? []).map((event) => event.type),
      commands: (contract.commands ?? []).map((command) => command.type),
      operations: (contract.operations ?? []).map((operation) => operation.id),
    };
  }
}
