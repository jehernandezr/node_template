import 'dart:async';

import 'package:api/api.dart';
import 'package:contracts/contracts.dart';

import '../shared/types/endpoint_draft.dart';
import '../shared/types/endpoint_not_found_exception.dart';
import 'webhooks_repository.dart';

/// [WebhooksRepository] over the webhooks API, with the generated
/// [WebhooksRoutes] and [ApiClient], which validates every request before it
/// is sent.
///
/// `WEBHOOKS.ENDPOINT.NOT_FOUND` becomes [EndpointNotFoundException]; any
/// other problem reaches the caller as [ApiErrorException]. [changes] emits
/// after each endpoint write made through this repository.
final class ApiWebhooksRepository implements WebhooksRepository {
  /// Repository over the webhooks API through [_client].
  ApiWebhooksRepository({required this._client});

  final ApiClient _client;
  final StreamController<void> _changes = StreamController<void>.broadcast();

  @override
  Future<List<EndpointView>> listEndpoints() async => (await _client.send(
    WebhooksRoutes.listEndpoints,
    const Empty(),
  )).endpoints;

  /// The contract has no route for one endpoint, so it is found in the list.
  @override
  Future<EndpointView> endpoint(String endpointId) async {
    for (final endpoint in await listEndpoints()) {
      if (endpoint.endpointId == endpointId) return endpoint;
    }
    throw EndpointNotFoundException(endpointId);
  }

  @override
  Future<EndpointSecretView> createEndpoint(EndpointDraft draft) async {
    final description = draft.description?.trim() ?? '';
    return _written(
      await _client.send(
        WebhooksRoutes.createEndpoint,
        CreateEndpointRequest(
          url: draft.url.trim(),
          eventTypes: [
            for (final type in WebhookEventType.values)
              if (draft.eventTypes.contains(type)) type,
          ],
          description: description.isEmpty ? null : description,
        ),
      ),
    );
  }

  @override
  Future<void> deleteEndpoint(String endpointId) async {
    await _orNotFound(
      endpointId,
      () => _client.send(
        WebhooksRoutes.deleteEndpoint,
        EndpointRequest(endpointId: endpointId),
      ),
    );
    _written(null);
  }

  @override
  Future<EndpointSecretView> rotateSecret(String endpointId) async => _written(
    await _orNotFound(
      endpointId,
      () => _client.send(
        WebhooksRoutes.rotateSecret,
        EndpointRequest(endpointId: endpointId),
      ),
    ),
  );

  @override
  Future<EndpointView> enableEndpoint(String endpointId) async => _written(
    await _orNotFound(
      endpointId,
      () => _client.send(
        WebhooksRoutes.enableEndpoint,
        EndpointRequest(endpointId: endpointId),
      ),
    ),
  );

  @override
  Future<List<DeliveryView>> listDeliveries(String endpointId) async =>
      (await _orNotFound(
        endpointId,
        () => _client.send(
          WebhooksRoutes.listDeliveries,
          EndpointRequest(endpointId: endpointId),
        ),
      )).deliveries;

  @override
  Future<DeliveryView> replayDelivery(String endpointId, String deliveryId) =>
      _orNotFound(
        endpointId,
        () => _client.send(
          WebhooksRoutes.replayDelivery,
          EndpointDeliveryRequest(
            endpointId: endpointId,
            deliveryId: deliveryId,
          ),
        ),
      );

  @override
  Stream<void> changes() => _changes.stream;

  @override
  void dispose() => unawaited(_changes.close());

  T _written<T>(T value) {
    if (!_changes.isClosed) _changes.add(null);
    return value;
  }

  /// Runs [call] for the endpoint [endpointId] and turns
  /// `WEBHOOKS.ENDPOINT.NOT_FOUND` into [EndpointNotFoundException].
  Future<T> _orNotFound<T>(String endpointId, Future<T> Function() call) async {
    try {
      return await call();
    } on ApiErrorException catch (error) {
      if (error.problem.code == WebhooksErrorCode.endpointNotFound.code) {
        throw EndpointNotFoundException(endpointId);
      }
      rethrow;
    }
  }
}
