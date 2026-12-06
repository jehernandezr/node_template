import type { z } from 'zod';
import type { ErrorCatalogEntry } from '../types/error-catalog-entry.type.ts';
import type { CommandDefinition } from './define-command.ts';
import type { EventDefinition } from './define-event.ts';
import type { QueueDefinition, TopicDefinition } from './define-messaging.ts';
import type { CallDefinition } from './define-call.ts';
import type { RouteDefinition } from './define-route.ts';
import { ServiceContractValidator } from './service-contract-validator.ts';

/** Value allowed in an exported constant. */
export type ConstantValue =
  string | number | boolean | readonly (string | number | boolean)[];

/** TypeScript enum with string values. */
export type StringEnum = Readonly<Record<string, string>>;

/**
 * Everything a service exposes: it is the input of `contracts-export`.
 * The keys of each map are the public names (types in PascalCase,
 * routes, calls, events, commands, topics and queues in camelCase).
 */
export interface ServiceContract {
  /** Service name in lowercase, same as the folder in `libs/contracts`. */
  readonly service: string;
  readonly description: string;
  readonly enums: Readonly<Record<string, StringEnum>>;
  readonly constants: Readonly<
    Record<string, Readonly<Record<string, ConstantValue>>>
  >;
  /** Named schemas. Every route, call and message uses schemas from here or from another contract. */
  readonly schemas: Readonly<Record<string, z.ZodType>>;
  readonly routes: Readonly<Record<string, RouteDefinition>>;
  readonly calls: Readonly<Record<string, CallDefinition>>;
  /** Events the service publishes. Each one goes in one of its `topics`. */
  readonly events: Readonly<Record<string, EventDefinition>>;
  /** Commands the service handles. Each one arrives at one of its `queues`. */
  readonly commands: Readonly<Record<string, CommandDefinition>>;
  /** Topics of the service, with the events it publishes on each one. */
  readonly topics: Readonly<Record<string, TopicDefinition>>;
  /** Queues the service consumes: its commands and its subscriptions. */
  readonly queues: Readonly<Record<string, QueueDefinition>>;
  /** Commands of other services (or its own) that this service sends. */
  readonly sends: readonly CommandDefinition[];
  /** Catalog of each error code enum, by enum name. */
  readonly errors: Readonly<Record<string, readonly ErrorCatalogEntry[]>>;
}

export type ServiceContractSpec = Partial<
  Omit<ServiceContract, 'service' | 'description'>
> &
  Pick<ServiceContract, 'service' | 'description'>;

const validator = new ServiceContractValidator();

/**
 * Assembles a service's contract and validates it with `ServiceContractValidator`.
 */
export function defineServiceContract(
  spec: ServiceContractSpec,
): ServiceContract {
  const contract: ServiceContract = {
    service: spec.service,
    description: spec.description,
    enums: spec.enums ?? {},
    constants: spec.constants ?? {},
    schemas: spec.schemas ?? {},
    routes: spec.routes ?? {},
    calls: spec.calls ?? {},
    events: spec.events ?? {},
    commands: spec.commands ?? {},
    topics: spec.topics ?? {},
    queues: spec.queues ?? {},
    sends: Object.freeze([...(spec.sends ?? [])]),
    errors: spec.errors ?? {},
  };
  validator.validate(contract);
  return Object.freeze(contract);
}
