import 'package:contracts/contracts.dart' show PlatformErrorCode;
import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'company_console_repository.dart';

/// In-memory company console with fixed data for the demo tenants.
///
/// A company it does not know gets the console the API gives for one: no
/// placement, no sagas and no subscription.
final class FakeCompanyConsoleRepository implements CompanyConsoleRepository {
  /// Demo repository with the latency and failures of [_behavior].
  FakeCompanyConsoleRepository({required this._behavior});

  static const List<String> _services = [
    'billing',
    'identity',
    'notifications',
    'reports',
    'tasks',
  ];

  static const Map<String, String> _regions = {
    't-001': 'eu-west-1',
    't-002': 'sa-east-1',
    't-003': 'us-east-1',
    't-004': 'sa-east-1',
    't-005': 'sa-east-1',
  };

  static final Map<String, CompanySaga> _sagas = {
    't-004': CompanySaga(
      id: '01J0000000000000000000MOVE',
      type: 'tenant-move',
      status: SagaStatus.requiresIntervention,
      direction: SagaDirection.forward,
      currentStep: 2,
      attempts: 3,
      lastErrorCode: PlatformErrorCode.dependencyUnavailable.code,
      updatedAt: DateTime.utc(2026, 12, 1, 9, 30),
    ),
  };

  final DemoBehavior _behavior;

  /// Whether the scope already released this repository.
  bool get isDisposed => _behavior.isDisposed;

  @override
  void dispose() => _behavior.dispose();

  @override
  Future<CompanyConsole> console(String tenantId) => _behavior.respond(() {
    final region = _regions[tenantId];
    final saga = _sagas[tenantId];
    return CompanyConsole(
      tenantId: tenantId,
      placements: [
        for (final service in _services)
          ServicePlacement(
            service: service,
            available: true,
            region: region,
            status: region == null ? null : 'active',
            shards: region == null ? const [] : ['$service-0'],
          ),
      ],
      sagas: [
        for (final service in _services)
          ServiceSagas(
            service: service,
            available: true,
            sagas: saga != null && service == 'identity' ? [saga] : const [],
          ),
      ],
      billing: CompanyBillingPanel(
        available: true,
        planName: region == null ? null : 'Pro',
        subscriptionStatus: region == null ? null : 'active',
        openInvoices: region == null ? 0 : 1,
      ),
    );
  }, operation: BackofficeOperation.companyConsole);
}
