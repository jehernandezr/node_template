/** Events a tenant can subscribe an endpoint to: the public names, kept apart from the internal event types. */
export enum WebhookEventType {
  TaskCreated = 'task.created',
  TaskUpdated = 'task.updated',
  TaskDeleted = 'task.deleted',
  FileReady = 'file.ready',
  FileDeleted = 'file.deleted',
}

/** Where a delivery to one endpoint stands. */
export enum DeliveryStatus {
  /** Waiting for its first attempt or for a retry. */
  Pending = 'pending',
  /** The endpoint answered 2xx. */
  Delivered = 'delivered',
  /** Every attempt failed, or the endpoint was disabled or removed before it succeeded. */
  Failed = 'failed',
}

/** Whether an endpoint receives deliveries. */
export enum EndpointStatus {
  Active = 'active',
  /** Stopped by the tenant or after repeated failed deliveries, until it is enabled again. */
  Disabled = 'disabled',
}
