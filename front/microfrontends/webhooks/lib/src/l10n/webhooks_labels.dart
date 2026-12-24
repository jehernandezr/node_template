import 'package:contracts/contracts.dart'
    show DeliveryStatus, EndpointStatus, WebhookEventType;

import 'generated/webhooks_localizations.dart';

/// Display names of the webhooks enums.
extension WebhooksLabels on WebhooksLocalizations {
  /// Display name of the event [type].
  String eventLabel(WebhookEventType type) => switch (type) {
    WebhookEventType.taskCreated => eventTaskCreated,
    WebhookEventType.taskUpdated => eventTaskUpdated,
    WebhookEventType.taskDeleted => eventTaskDeleted,
    WebhookEventType.fileReady => eventFileReady,
    WebhookEventType.fileDeleted => eventFileDeleted,
  };

  /// Display name of the endpoint [status].
  String endpointStatusLabel(EndpointStatus status) => switch (status) {
    EndpointStatus.active => statusActive,
    EndpointStatus.disabled => statusDisabled,
  };

  /// Display name of the delivery [status].
  String deliveryStatusLabel(DeliveryStatus status) => switch (status) {
    DeliveryStatus.pending => deliveryPending,
    DeliveryStatus.delivered => deliveryDelivered,
    DeliveryStatus.failed => deliveryFailed,
  };
}
