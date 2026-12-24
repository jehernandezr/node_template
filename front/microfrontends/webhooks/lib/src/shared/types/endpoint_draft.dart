import 'package:contracts/contracts.dart' show WebhookEventType;

/// What the user types to register an endpoint.
final class EndpointDraft {
  /// Draft for [url] that receives [eventTypes], with an optional
  /// [description].
  const EndpointDraft({
    required this.url,
    required this.eventTypes,
    this.description,
  });

  /// HTTPS address that receives the events.
  final String url;

  /// Events sent to the endpoint, at least one.
  final Set<WebhookEventType> eventTypes;

  /// Note that tells the endpoints apart, or null.
  final String? description;
}
