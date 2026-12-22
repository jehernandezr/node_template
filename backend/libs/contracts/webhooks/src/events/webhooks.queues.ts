import { defineQueue } from '@contracts/platform';
import {
  FileDeletedEvent,
  FileReadyEvent,
  FilesEventsTopic,
} from '@contracts/files';
import {
  TaskCreatedEvent,
  TaskDeletedEvent,
  TaskUpdatedEvent,
  TasksEventsTopic,
} from '@contracts/tasks';
import { WebhooksQueue } from '../enums/identifiers.enum.ts';

/** The events tenants can receive on their endpoints, from the services that publish them. */
export const WebhooksEventsQueue = defineQueue({
  name: WebhooksQueue.Events,
  subscriptions: [
    {
      topic: TasksEventsTopic,
      events: [TaskCreatedEvent, TaskUpdatedEvent, TaskDeletedEvent],
    },
    { topic: FilesEventsTopic, events: [FileReadyEvent, FileDeletedEvent] },
  ],
  description:
    'Tasks and files events, so webhooks records one delivery for each endpoint of the tenant that subscribed to them.',
});
