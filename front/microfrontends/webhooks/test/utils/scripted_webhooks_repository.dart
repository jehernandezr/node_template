import 'dart:async';

import 'package:contracts/contracts.dart';
import 'package:mf_webhooks/src/data/webhooks_repository.dart';
import 'package:mf_webhooks/src/shared/types/endpoint_draft.dart';

/// Repository whose reads finish when the test completes them, so a test can
/// see the loading state or answer after it disposed the controller. Writes
/// are not scripted.
final class ScriptedWebhooksRepository implements WebhooksRepository {
  /// One completer per call to `listEndpoints`, in call order.
  final List<Completer<List<EndpointView>>> lists = [];

  /// One completer per call to `endpoint`, in call order.
  final List<Completer<EndpointView>> endpoints = [];

  /// One completer per call to `listDeliveries`, in call order.
  final List<Completer<List<DeliveryView>>> deliveries = [];

  @override
  Future<List<EndpointView>> listEndpoints() => _next(lists);

  @override
  Future<EndpointView> endpoint(String endpointId) => _next(endpoints);

  @override
  Future<List<DeliveryView>> listDeliveries(String endpointId) =>
      _next(deliveries);

  @override
  Future<EndpointSecretView> createEndpoint(EndpointDraft draft) =>
      throw UnimplementedError();

  @override
  Future<void> deleteEndpoint(String endpointId) => throw UnimplementedError();

  @override
  Future<EndpointSecretView> rotateSecret(String endpointId) =>
      throw UnimplementedError();

  @override
  Future<EndpointView> enableEndpoint(String endpointId) =>
      throw UnimplementedError();

  @override
  Future<DeliveryView> replayDelivery(String endpointId, String deliveryId) =>
      throw UnimplementedError();

  @override
  Stream<void> changes() => const Stream.empty();

  @override
  void dispose() {}

  static Future<T> _next<T>(List<Completer<T>> calls) {
    final completer = Completer<T>();
    calls.add(completer);
    return completer.future;
  }
}
