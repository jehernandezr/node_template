import 'package:contracts/contracts.dart'
    show DeliveryView, EndpointSecretView, EndpointView;
import 'package:shell_core/shell_core.dart';

import '../shared/types/endpoint_draft.dart';

/// Access to the outgoing webhook endpoints of the tenant. Screens depend
/// only on this interface.
///
/// The scope of the identity disposes it (see [ScopedResource]). An unknown
/// endpoint is an `EndpointNotFoundException`; any other refusal of the API
/// surfaces as `ApiErrorException` (from `contracts`).
abstract interface class WebhooksRepository implements ScopedResource {
  /// Every endpoint of the tenant.
  Future<List<EndpointView>> listEndpoints();

  /// The endpoint [endpointId].
  Future<EndpointView> endpoint(String endpointId);

  /// Registers an endpoint from [draft]. The secret in the answer is shown
  /// only this once.
  Future<EndpointSecretView> createEndpoint(EndpointDraft draft);

  /// Removes the endpoint [endpointId]; its pending deliveries are abandoned.
  Future<void> deleteEndpoint(String endpointId);

  /// Gives the endpoint [endpointId] a new signing secret, shown only once.
  Future<EndpointSecretView> rotateSecret(String endpointId);

  /// Turns the endpoint [endpointId] on again after it was disabled.
  Future<EndpointView> enableEndpoint(String endpointId);

  /// The latest deliveries of the endpoint [endpointId], newest first.
  Future<List<DeliveryView>> listDeliveries(String endpointId);

  /// Schedules the failed delivery [deliveryId] of [endpointId] again.
  Future<DeliveryView> replayDelivery(String endpointId, String deliveryId);

  /// Emits after every endpoint registered, changed or removed through this
  /// repository. Screens that show endpoints reload when it emits.
  Stream<void> changes();
}
