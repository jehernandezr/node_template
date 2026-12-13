import 'package:flutter/foundation.dart';
import 'package:ui/ui.dart';

import '../data/backoffice_repository.dart';
import '../data/company_console_repository.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// State of the tenant detail: the tenant, its audit log and the status
/// changes an operator applies to it.
///
/// Future.wait keeps the original error; a record of futures would wrap it in a ParallelWaitError, which is an Error and escapes the loader.
final class TenantDetailController extends ChangeNotifier {
  /// Controller of one tenant, read from [repository] and changed through
  /// [consoleRepository].
  TenantDetailController(
    BackofficeRepository repository,
    CompanyConsoleRepository consoleRepository, {
    required this._tenantId,
  }) : _repository = repository,
       _consoleRepository = consoleRepository {
    _loader = AsyncLoader<TenantWithAudit>(_fetch);
    _runner = ActionRunner();
    _loader.addListener(notifyListeners);
    _runner.addListener(notifyListeners);
  }

  final BackofficeRepository _repository;
  final CompanyConsoleRepository _consoleRepository;
  final String _tenantId;
  late final AsyncLoader<TenantWithAudit> _loader;
  late final ActionRunner _runner;

  /// The tenant (null inside when it does not exist) and its audit log.
  AsyncValue<TenantWithAudit> get detail => _loader.value;

  /// Whether a status change is running.
  bool get isBusy => _runner.isRunning;

  /// Loads both in parallel; also the retry.
  Future<void> start() => _loader.load();

  /// Applies [change] with the operator's [reason] and, on success, shows the
  /// status the API returned. Returns what the change gave.
  Future<ActionResult<TenantStatus>> changeStatus(
    CompanyStatusChange change,
    String reason,
  ) async {
    final result = await _runner.run(
      () => _consoleRepository.changeStatus(_tenantId, change, reason: reason),
    );
    final current = _loader.value.valueOrNull;
    final tenant = current?.tenant;
    if (result case ActionSucceeded(value: final status)
        when current != null && tenant != null) {
      _loader.setData(
        TenantWithAudit(
          tenant: tenant.withStatus(status),
          audit: current.audit,
        ),
      );
    }
    return result;
  }

  /// The shard groups the tenant can move to. Returns what the request gave.
  Future<ActionResult<List<CompanyMoveTarget>>> moveTargets() =>
      _runner.run(() => _consoleRepository.moveTargets(_tenantId));

  /// Starts the move of the tenant to [targetGroup] with the operator's
  /// [reason]. Returns the id of the saga that runs it, or the failure.
  Future<ActionResult<String>> move(String targetGroup, String reason) =>
      _runner.run(
        () => _consoleRepository.move(_tenantId, targetGroup, reason: reason),
      );

  Future<TenantWithAudit> _fetch() async {
    final tenant = _repository.tenant(_tenantId);
    final audit = _repository.tenantAudit(_tenantId);
    await Future.wait<Object?>([tenant, audit]);
    return TenantWithAudit(tenant: await tenant, audit: await audit);
  }

  @override
  void dispose() {
    _loader.dispose();
    _runner.dispose();
    super.dispose();
  }
}
