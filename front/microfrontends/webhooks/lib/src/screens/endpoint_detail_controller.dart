import 'dart:async';

import 'package:contracts/contracts.dart' show EndpointSecretView;
import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/webhooks_repository.dart';
import '../shared/types/endpoint_detail.dart';

/// State and actions of one endpoint and its deliveries.
final class EndpointDetailController extends ChangeNotifier {
  /// Controller over [repository] for the endpoint [endpointId]. Call
  /// [start] once.
  EndpointDetailController(
    WebhooksRepository repository, {
    required this.endpointId,
  }) : _repository = repository,
       _runner = ActionRunner() {
    _loader = AsyncLoader(_load);
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  /// Id of the endpoint shown.
  final String endpointId;

  final WebhooksRepository _repository;
  final ActionRunner _runner;
  late final AsyncLoader<EndpointDetail> _loader;

  /// The endpoint with its deliveries, or the state of the load.
  AsyncValue<EndpointDetail> get detail => _loader.value;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the endpoint and its deliveries. Call it again to retry.
  Future<void> start() => _loader.load();

  /// Gives the endpoint a new signing secret, shown only once.
  Future<ActionResult<EndpointSecretView>> rotateSecret() =>
      _reloading(() => _repository.rotateSecret(endpointId));

  /// Turns the endpoint on again.
  Future<ActionResult<void>> enable() =>
      _reloading(() => _repository.enableEndpoint(endpointId));

  /// Schedules the failed delivery [deliveryId] again.
  Future<ActionResult<void>> replay(String deliveryId) =>
      _reloading(() => _repository.replayDelivery(endpointId, deliveryId));

  /// Removes the endpoint. The screen leaves the page when it succeeds.
  Future<ActionResult<void>> delete() =>
      _runner.run(() => _repository.deleteEndpoint(endpointId));

  Future<EndpointDetail> _load() async {
    final endpoint = await _repository.endpoint(endpointId);
    final deliveries = await _repository.listDeliveries(endpointId);
    return EndpointDetail(endpoint: endpoint, deliveries: deliveries);
  }

  Future<ActionResult<T>> _reloading<T>(Future<T> Function() action) async {
    final result = await _runner.run(action);
    if (result is ActionSucceeded<T>) {
      unawaited(_loader.load(keepCurrent: true));
    }
    return result;
  }

  @override
  void dispose() {
    _loader.dispose();
    _runner.dispose();
    super.dispose();
  }
}
