import { TasksEvent } from '@contracts/tasks';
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
import {
  RecordDeliveriesUseCase,
  type PublishedEvent,
} from '../../application/record-deliveries.use-case.ts';
import { SendDueDeliveriesUseCase } from '../../application/send-due-deliveries.use-case.ts';
import { InMemoryDeliveryStore } from './doubles/in-memory-delivery-store.ts';
import { RecordingWebhookSender } from './doubles/recording-webhook-sender.ts';
import { InMemoryEndpointStore } from './doubles/in-memory-endpoint-store.ts';

/** The endpoints and deliveries use cases over in-memory stores and a recording sender, with a fixed clock. */
export class EndpointsHarness {
  private static readonly ids = new SequentialIdGenerator();
  static readonly TENANT = EndpointsHarness.ids.next().toString();
  static readonly OTHER_TENANT = EndpointsHarness.ids.next().toString();

  readonly clock = new FixedClock();
  readonly store = new InMemoryEndpointStore();
  readonly deliveryStore = new InMemoryDeliveryStore();
  readonly sender = new RecordingWebhookSender();
  private readonly ids = new SequentialIdGenerator();
  private readonly transactions = new InMemoryTransactionManager();
  readonly endpoints = new ManageEndpointsUseCase(
    this.store,
    this.deliveryStore,
    this.transactions,
    this.ids,
    new SequentialRandomSource(),
    this.clock,
  );
  readonly record = new RecordDeliveriesUseCase(
    this.store,
    this.deliveryStore,
    this.transactions,
    this.ids,
    this.clock,
  );
  readonly send = new SendDueDeliveriesUseCase(
    this.deliveryStore,
    this.store,
    this.sender,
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

  /**
   * An event of another service, as the queue delivers it.
   * @param overrides Fields to change.
   * @returns The event.
   */
  event(overrides: Partial<PublishedEvent> = {}): PublishedEvent {
    return {
      messageId: this.ids.next().toString(),
      tenantId: EndpointsHarness.TENANT,
      type: TasksEvent.TaskCreated,
      time: this.clock.now().toISOString(),
      data: { taskId: 'task-1', title: 'Write the report' },
      ...overrides,
    };
  }
}
