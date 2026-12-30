/** Identifiers of the internal RPCs of webhooks. */
export enum WebhooksRpc {
  TenantMoveSync = 'webhooks.tenant-move.sync.v1',
  TenantMoveFinalize = 'webhooks.tenant-move.finalize.v1',
  TenantMoveAbort = 'webhooks.tenant-move.abort.v1',
  TenantMovePoint = 'webhooks.tenant-move.point.v1',
  TenantMoveUnpoint = 'webhooks.tenant-move.unpoint.v1',
  TenantMoveReopen = 'webhooks.tenant-move.reopen.v1',
  TenantMoveCleanup = 'webhooks.tenant-move.cleanup.v1',
  TenantMoveErase = 'webhooks.tenant-move.erase.v1',
  TenantDirectoryPlace = 'webhooks.tenant-directory.place.v1',
  TenantDirectoryRemove = 'webhooks.tenant-directory.remove.v1',
  TenantDirectoryDescribe = 'webhooks.tenant-directory.describe.v1',
  ScheduledJobsList = 'webhooks.jobs.list.v1',
  ScheduledJobRuns = 'webhooks.jobs.runs.v1',
  ScheduledJobRun = 'webhooks.jobs.run.v1',
  LongJobsList = 'webhooks.jobs.long-list.v1',
  LongJobCancel = 'webhooks.jobs.long-cancel.v1',
  FeatureFlagsList = 'webhooks.flags.list.v1',
  FeatureFlagPut = 'webhooks.flags.put.v1',
  FeatureFlagRemove = 'webhooks.flags.remove.v1',
}

/** Error codes of the webhooks service. */
export enum WebhooksErrorCode {
  EndpointNotFound = 'WEBHOOKS.ENDPOINT.NOT_FOUND',
  UrlNotAllowed = 'WEBHOOKS.ENDPOINT.URL_NOT_ALLOWED',
  LimitReached = 'WEBHOOKS.ENDPOINT.LIMIT_REACHED',
  EndpointDisabled = 'WEBHOOKS.ENDPOINT.DISABLED',
  DeliveryNotFound = 'WEBHOOKS.DELIVERY.NOT_FOUND',
  DeliveryNotFailed = 'WEBHOOKS.DELIVERY.NOT_FAILED',
}

/** Identifiers of the public routes of webhooks. */
export enum WebhooksRoute {
  ListEndpoints = 'webhooks.endpoints.list',
  CreateEndpoint = 'webhooks.endpoint.create',
  DeleteEndpoint = 'webhooks.endpoint.delete',
  RotateSecret = 'webhooks.endpoint.secret.rotate',
  EnableEndpoint = 'webhooks.endpoint.enable',
  ListDeliveries = 'webhooks.endpoint.deliveries.list',
  ReplayDelivery = 'webhooks.endpoint.delivery.replay',
}

/** Queues of webhooks. */
export enum WebhooksQueue {
  Events = 'webhooks-events',
}
