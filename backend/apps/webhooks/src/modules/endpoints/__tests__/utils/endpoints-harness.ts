import {
  WebhookEventType,
  type CreateEndpointRequest,
} from '@contracts/webhooks';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
  SequentialRandomSource,
} from '@platform/kernel/test-utils';
import { ManageEndpointsUseCase } from '../../application/manage-endpoints.use-case.ts';
import { InMemoryEndpointStore } from './doubles/in-memory-endpoint-store.ts';

/** The endpoints use case over an in-memory store, with a fixed clock, sequential ids and sequential bytes. */
export class EndpointsHarness {
  private static readonly ids = new SequentialIdGenerator();
  static readonly TENANT = EndpointsHarness.ids.next().toString();
  static readonly OTHER_TENANT = EndpointsHarness.ids.next().toString();

  readonly clock = new FixedClock();
  readonly store = new InMemoryEndpointStore();
  readonly endpoints = new ManageEndpointsUseCase(
    this.store,
    new InMemoryTransactionManager(),
    new SequentialIdGenerator(),
    new SequentialRandomSource(),
    this.clock,
  );

  /**
   * A valid request to register an endpoint.
   * @param overrides Fields to change.
   * @returns The request.
   */
  request(
    overrides: Partial<CreateEndpointRequest> = {},
  ): CreateEndpointRequest {
    return {
      url: 'https://hooks.example.com/node-template',
      eventTypes: [WebhookEventType.TaskCreated],
      description: null,
      ...overrides,
    };
  }
}
