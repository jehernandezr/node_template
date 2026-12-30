// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

/// Event an endpoint receives.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum WebhookEventType {
  taskCreated('task.created'),
  taskUpdated('task.updated'),
  taskDeleted('task.deleted'),
  fileReady('file.ready'),
  fileDeleted('file.deleted');

  const WebhookEventType(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static WebhookEventType? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Whether the endpoint receives deliveries.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum EndpointStatus {
  active('active'),
  disabled('disabled');

  const EndpointStatus(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static EndpointStatus? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Where the delivery stands.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum DeliveryStatus {
  pending('pending'),
  delivered('delivered'),
  failed('failed');

  const DeliveryStatus(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static DeliveryStatus? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Public error codes of the `webhooks` contract.
///
/// Only includes codes with `public` audience: internal ones never
/// reach the client. [messageKey] is the message key in the ARB.
enum WebhooksErrorCode {
  /// The endpoint does not exist.
  endpointNotFound(
    'WEBHOOKS.ENDPOINT.NOT_FOUND',
    httpStatus: 404,
    retryable: false,
    messageKey: 'error_webhooks_endpoint_not_found',
  ),

  /// The address is not an HTTPS address on the public internet.
  urlNotAllowed(
    'WEBHOOKS.ENDPOINT.URL_NOT_ALLOWED',
    httpStatus: 400,
    retryable: false,
    messageKey: 'error_webhooks_endpoint_url_not_allowed',
  ),

  /// The tenant already has as many endpoints as allowed.
  limitReached(
    'WEBHOOKS.ENDPOINT.LIMIT_REACHED',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_webhooks_endpoint_limit_reached',
  ),

  /// The endpoint is disabled; enable it first.
  endpointDisabled(
    'WEBHOOKS.ENDPOINT.DISABLED',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_webhooks_endpoint_disabled',
  ),

  /// The delivery does not exist in the endpoint.
  deliveryNotFound(
    'WEBHOOKS.DELIVERY.NOT_FOUND',
    httpStatus: 404,
    retryable: false,
    messageKey: 'error_webhooks_delivery_not_found',
  ),

  /// Only a failed delivery can be sent again.
  deliveryNotFailed(
    'WEBHOOKS.DELIVERY.NOT_FAILED',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_webhooks_delivery_not_failed',
  );

  const WebhooksErrorCode(
    this.code, {
    required this.httpStatus,
    required this.retryable,
    required this.messageKey,
  });

  /// Exact code sent by the backend, for example `WEBHOOKS.ENDPOINT.NOT_FOUND`.
  final String code;

  /// HTTP status the backend responds with.
  final int httpStatus;

  /// Whether the client may retry the same request.
  final bool retryable;

  /// ARB key of the human-readable message.
  final String messageKey;

  /// Same as [code].
  String get wireCode => code;

  /// Value with [code], or null if this client does not know it.
  static WebhooksErrorCode? fromCode(String code) {
    for (final value in values) {
      if (value.code == code) return value;
    }
    return null;
  }

  /// Same as [fromCode].
  static WebhooksErrorCode? tryParse(String code) => fromCode(code);
}

/// Enum `WebhooksQueue` of the `webhooks` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum WebhooksQueue {
  events('webhooks-events');

  const WebhooksQueue(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static WebhooksQueue? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `WebhooksRoute` of the `webhooks` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum WebhooksRoute {
  listEndpoints('webhooks.endpoints.list'),
  createEndpoint('webhooks.endpoint.create'),
  deleteEndpoint('webhooks.endpoint.delete'),
  rotateSecret('webhooks.endpoint.secret.rotate'),
  enableEndpoint('webhooks.endpoint.enable'),
  listDeliveries('webhooks.endpoint.deliveries.list'),
  replayDelivery('webhooks.endpoint.delivery.replay');

  const WebhooksRoute(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static WebhooksRoute? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `WebhooksRpc` of the `webhooks` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum WebhooksRpc {
  tenantMoveSync('webhooks.tenant-move.sync.v1'),
  tenantMoveFinalize('webhooks.tenant-move.finalize.v1'),
  tenantMoveAbort('webhooks.tenant-move.abort.v1'),
  tenantMovePoint('webhooks.tenant-move.point.v1'),
  tenantMoveUnpoint('webhooks.tenant-move.unpoint.v1'),
  tenantMoveReopen('webhooks.tenant-move.reopen.v1'),
  tenantMoveCleanup('webhooks.tenant-move.cleanup.v1'),
  tenantMoveErase('webhooks.tenant-move.erase.v1'),
  tenantDirectoryPlace('webhooks.tenant-directory.place.v1'),
  tenantDirectoryRemove('webhooks.tenant-directory.remove.v1'),
  tenantDirectoryDescribe('webhooks.tenant-directory.describe.v1'),
  scheduledJobsList('webhooks.jobs.list.v1'),
  scheduledJobRuns('webhooks.jobs.runs.v1'),
  scheduledJobRun('webhooks.jobs.run.v1'),
  longJobsList('webhooks.jobs.long-list.v1'),
  longJobCancel('webhooks.jobs.long-cancel.v1'),
  featureFlagsList('webhooks.flags.list.v1'),
  featureFlagPut('webhooks.flags.put.v1'),
  featureFlagRemove('webhooks.flags.remove.v1');

  const WebhooksRpc(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static WebhooksRpc? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}
