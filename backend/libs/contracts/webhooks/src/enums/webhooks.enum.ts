/** Events a tenant can subscribe an endpoint to: the public names, kept apart from the internal event types. */
export enum WebhookEventType {
  TaskCreated = 'task.created',
  TaskUpdated = 'task.updated',
  TaskDeleted = 'task.deleted',
  FileReady = 'file.ready',
  FileDeleted = 'file.deleted',
}

/** Whether an endpoint receives deliveries. */
export enum EndpointStatus {
  Active = 'active',
  /** Stopped by the tenant or after repeated failed deliveries, until it is enabled again. */
  Disabled = 'disabled',
}
