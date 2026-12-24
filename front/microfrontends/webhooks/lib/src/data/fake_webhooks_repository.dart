import 'dart:async';
import 'dart:math';

import 'package:contracts/contracts.dart';
import 'package:shell_core/shell_core.dart';

import '../shared/enums/webhooks_operation.dart';
import '../shared/types/endpoint_draft.dart';
import '../shared/types/endpoint_not_found_exception.dart';
import 'webhooks_repository.dart';

/// In-memory [WebhooksRepository] for the demo mode. Latency, programmed
/// failures and the clock come from [DemoBehavior].
///
/// It refuses what the API refuses, with the same error codes: an address
/// that is not HTTPS, more than [WebhooksLimits.endpointsMax] endpoints, a
/// replay on a disabled endpoint or of a delivery that has not failed. It
/// sends nothing: deliveries only change when the user replays one.
final class FakeWebhooksRepository implements WebhooksRepository {
  /// Demo repository. Without [endpoints] it holds the demo endpoints, and
  /// [deliveries] maps an endpoint id to its deliveries, newest first.
  FakeWebhooksRepository({
    DemoBehavior? behavior,
    Iterable<EndpointView>? endpoints,
    Map<String, List<DeliveryView>>? deliveries,
    Random? random,
  }) : _behavior = behavior ?? DemoBehavior(),
       _random = random ?? Random() {
    final now = _behavior.now();
    _endpoints.addAll(endpoints ?? demoEndpoints(now));
    for (final MapEntry(:key, :value)
        in (deliveries ?? demoDeliveries(now)).entries) {
      _deliveries[key] = List.of(value);
    }
  }

  /// Id of the active demo endpoint, which has a failed delivery.
  static const String demoActiveId = 'demo-endpoint-crm';

  /// Id of the disabled demo endpoint.
  static const String demoDisabledId = 'demo-endpoint-erp';

  /// Id of the failed delivery of [demoActiveId].
  static const String demoFailedDeliveryId = 'demo-delivery-failed';

  /// The demo endpoints, created a few days before [now].
  static List<EndpointView> demoEndpoints(DateTime now) => [
    EndpointView(
      endpointId: demoActiveId,
      url: 'https://hooks.example.com/crm',
      eventTypes: const [
        WebhookEventType.taskCreated,
        WebhookEventType.taskUpdated,
      ],
      description: 'CRM',
      status: EndpointStatus.active,
      createdAt: now.subtract(const Duration(days: 9)),
      secretRotatedAt: now.subtract(const Duration(days: 9)),
    ),
    EndpointView(
      endpointId: demoDisabledId,
      url: 'https://erp.example.com/webhooks',
      eventTypes: const [WebhookEventType.fileReady],
      description: null,
      status: EndpointStatus.disabled,
      createdAt: now.subtract(const Duration(days: 4)),
      secretRotatedAt: now.subtract(const Duration(days: 4)),
    ),
  ];

  /// The demo deliveries: one of each status for [demoActiveId].
  static Map<String, List<DeliveryView>> demoDeliveries(DateTime now) => {
    demoActiveId: [
      DeliveryView(
        deliveryId: 'demo-delivery-pending',
        eventType: WebhookEventType.taskUpdated,
        status: DeliveryStatus.pending,
        attempts: 0,
        createdAt: now.subtract(const Duration(minutes: 2)),
        lastAttemptAt: null,
        nextAttemptAt: now,
        lastResponseStatus: null,
        lastError: null,
      ),
      DeliveryView(
        deliveryId: demoFailedDeliveryId,
        eventType: WebhookEventType.taskCreated,
        status: DeliveryStatus.failed,
        attempts: 8,
        createdAt: now.subtract(const Duration(days: 2)),
        lastAttemptAt: now.subtract(const Duration(hours: 3)),
        nextAttemptAt: null,
        lastResponseStatus: 503,
        lastError: 'HTTP 503',
      ),
      DeliveryView(
        deliveryId: 'demo-delivery-delivered',
        eventType: WebhookEventType.taskCreated,
        status: DeliveryStatus.delivered,
        attempts: 1,
        createdAt: now.subtract(const Duration(days: 3)),
        lastAttemptAt: now.subtract(const Duration(days: 3)),
        nextAttemptAt: null,
        lastResponseStatus: 200,
        lastError: null,
      ),
    ],
  };

  final DemoBehavior _behavior;
  final Random _random;
  final List<EndpointView> _endpoints = [];
  final Map<String, List<DeliveryView>> _deliveries = {};
  final StreamController<void> _changes = StreamController<void>.broadcast();
  int _sequence = 0;

  /// Whether the scope already released this repository.
  bool get isDisposed => _behavior.isDisposed;

  @override
  Future<List<EndpointView>> listEndpoints() => _behavior.respond(
    () => List.unmodifiable(_endpoints),
    operation: WebhooksOperation.listEndpoints,
  );

  @override
  Future<EndpointView> endpoint(String endpointId) => _behavior.respond(
    () => _endpoints[_indexOf(endpointId)],
    operation: WebhooksOperation.listEndpoints,
  );

  @override
  Future<EndpointSecretView> createEndpoint(EndpointDraft draft) =>
      _behavior.respond(() {
        final url = Uri.tryParse(draft.url.trim());
        if (url == null || url.scheme != 'https' || url.host.isEmpty) {
          throw _refusal(WebhooksErrorCode.urlNotAllowed);
        }
        if (_endpoints.length >= WebhooksLimits.endpointsMax) {
          throw _refusal(WebhooksErrorCode.limitReached);
        }
        final now = _behavior.now();
        final description = draft.description?.trim() ?? '';
        final endpoint = EndpointView(
          endpointId: 'demo-endpoint-${++_sequence}',
          url: url.toString(),
          eventTypes: [
            for (final type in WebhookEventType.values)
              if (draft.eventTypes.contains(type)) type,
          ],
          description: description.isEmpty ? null : description,
          status: EndpointStatus.active,
          createdAt: now,
          secretRotatedAt: now,
        );
        _endpoints.add(endpoint);
        _changes.add(null);
        return EndpointSecretView(endpoint: endpoint, secret: _secret());
      }, operation: WebhooksOperation.createEndpoint);

  @override
  Future<void> deleteEndpoint(String endpointId) => _behavior.respond(() {
    _endpoints.removeAt(_indexOf(endpointId));
    _deliveries.remove(endpointId);
    _changes.add(null);
  }, operation: WebhooksOperation.deleteEndpoint);

  @override
  Future<EndpointSecretView> rotateSecret(String endpointId) =>
      _behavior.respond(() {
        final endpoint = _replace(
          endpointId,
          (current) => _copy(current, secretRotatedAt: _behavior.now()),
        );
        return EndpointSecretView(endpoint: endpoint, secret: _secret());
      }, operation: WebhooksOperation.rotateSecret);

  @override
  Future<EndpointView> enableEndpoint(String endpointId) => _behavior.respond(
    () => _replace(
      endpointId,
      (current) => _copy(current, status: EndpointStatus.active),
    ),
    operation: WebhooksOperation.enableEndpoint,
  );

  @override
  Future<List<DeliveryView>> listDeliveries(String endpointId) =>
      _behavior.respond(() {
        _indexOf(endpointId);
        return List.unmodifiable(_deliveries[endpointId] ?? const []);
      }, operation: WebhooksOperation.listDeliveries);

  @override
  Future<DeliveryView> replayDelivery(String endpointId, String deliveryId) =>
      _behavior.respond(() {
        final endpoint = _endpoints[_indexOf(endpointId)];
        if (endpoint.status != EndpointStatus.active) {
          throw _refusal(WebhooksErrorCode.endpointDisabled);
        }
        final deliveries = _deliveries[endpointId] ?? const [];
        final index = deliveries.indexWhere(
          (delivery) => delivery.deliveryId == deliveryId,
        );
        if (index < 0) throw _refusal(WebhooksErrorCode.deliveryNotFound);
        final delivery = deliveries[index];
        if (delivery.status != DeliveryStatus.failed) {
          throw _refusal(WebhooksErrorCode.deliveryNotFailed);
        }
        final replayed = DeliveryView(
          deliveryId: delivery.deliveryId,
          eventType: delivery.eventType,
          status: DeliveryStatus.pending,
          attempts: 0,
          createdAt: delivery.createdAt,
          lastAttemptAt: delivery.lastAttemptAt,
          nextAttemptAt: _behavior.now(),
          lastResponseStatus: delivery.lastResponseStatus,
          lastError: delivery.lastError,
        );
        deliveries[index] = replayed;
        return replayed;
      }, operation: WebhooksOperation.replayDelivery);

  @override
  Stream<void> changes() => _changes.stream;

  @override
  void dispose() {
    _behavior.dispose();
    unawaited(_changes.close());
  }

  int _indexOf(String endpointId) {
    final index = _endpoints.indexWhere(
      (endpoint) => endpoint.endpointId == endpointId,
    );
    if (index < 0) throw EndpointNotFoundException(endpointId);
    return index;
  }

  EndpointView _replace(
    String endpointId,
    EndpointView Function(EndpointView current) change,
  ) {
    final index = _indexOf(endpointId);
    final changed = _endpoints[index] = change(_endpoints[index]);
    _changes.add(null);
    return changed;
  }

  /// A signing secret in the Standard Webhooks form, random for each call.
  String _secret() {
    const alphabet =
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    final body = String.fromCharCodes([
      for (var i = 0; i < 43; i++)
        alphabet.codeUnitAt(_random.nextInt(alphabet.length)),
    ]);
    return 'whsec_$body=';
  }

  static EndpointView _copy(
    EndpointView current, {
    EndpointStatus? status,
    DateTime? secretRotatedAt,
  }) => EndpointView(
    endpointId: current.endpointId,
    url: current.url,
    eventTypes: current.eventTypes,
    description: current.description,
    status: status ?? current.status,
    createdAt: current.createdAt,
    secretRotatedAt: secretRotatedAt ?? current.secretRotatedAt,
  );

  static ApiErrorException _refusal(WebhooksErrorCode code) =>
      ApiErrorException(
        ProblemDetails(
          type: 'about:blank',
          title: code.code,
          status: code.httpStatus,
          code: code.code,
        ),
      );
}
