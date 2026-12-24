import 'dart:async';

import 'package:contracts/contracts.dart' show EndpointSecretView, EndpointView;
import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/webhooks_repository.dart';
import '../shared/types/endpoint_draft.dart';

/// State and actions of the endpoints list.
final class EndpointsListController extends ChangeNotifier {
  /// Controller over [repository]. Call [start] once.
  EndpointsListController(WebhooksRepository repository)
    : _repository = repository,
      _loader = AsyncLoader(repository.listEndpoints),
      _runner = ActionRunner() {
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final WebhooksRepository _repository;
  final AsyncLoader<List<EndpointView>> _loader;
  final ActionRunner _runner;
  StreamSubscription<void>? _changes;

  /// The endpoints, or the state of the load.
  AsyncValue<List<EndpointView>> get endpoints => _loader.value;

  /// Whether an action is running.
  bool get isBusy => _runner.isRunning;

  /// Loads the endpoints and reloads them whenever the repository changes.
  /// Call it again to retry after an error.
  Future<void> start() {
    _changes ??= _repository.changes().listen(
      (_) => unawaited(_loader.load(keepCurrent: true)),
    );
    return _loader.load();
  }

  /// Registers an endpoint from [draft]; the list reloads through the
  /// repository changes. The secret in the result is shown only this once.
  Future<ActionResult<EndpointSecretView>> create(EndpointDraft draft) =>
      _runner.run(() => _repository.createEndpoint(draft));

  @override
  void dispose() {
    unawaited(_changes?.cancel());
    _loader.dispose();
    _runner.dispose();
    super.dispose();
  }
}
