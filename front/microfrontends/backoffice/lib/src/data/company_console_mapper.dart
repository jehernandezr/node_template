import 'package:contracts/contracts.dart' as api;

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// Turns the backoffice API's company console into the screen types.
abstract final class CompanyConsoleMapper {
  static const Map<api.TenantSagaStatus, SagaStatus> _statuses = {
    api.TenantSagaStatus.running: SagaStatus.running,
    api.TenantSagaStatus.suspended: SagaStatus.suspended,
    api.TenantSagaStatus.compensating: SagaStatus.compensating,
    api.TenantSagaStatus.completed: SagaStatus.completed,
    api.TenantSagaStatus.compensated: SagaStatus.compensated,
    api.TenantSagaStatus.compensationFailed: SagaStatus.compensationFailed,
    api.TenantSagaStatus.requiresIntervention: SagaStatus.requiresIntervention,
  };

  static const Map<api.TenantSagaDirection, SagaDirection> _directions = {
    api.TenantSagaDirection.forward: SagaDirection.forward,
    api.TenantSagaDirection.compensate: SagaDirection.compensation,
  };

  /// The console of [console], keeping each panel null when the API left it
  /// out.
  static CompanyConsole console(api.CompanyConsole console) => CompanyConsole(
    tenantId: console.tenantId,
    placements: console.placements?.map(placement).toList(),
    sagas: console.sagas?.map(sagas).toList(),
    billing: switch (console.billing) {
      final api.CompanyBilling billing => CompanyConsoleMapper.billing(billing),
      null => null,
    },
  );

  /// The placement one service reported.
  static ServicePlacement placement(api.CompanyServicePlacement source) =>
      ServicePlacement(
        service: source.service,
        available: source.available,
        region: source.placement?.region,
        status: source.placement?.status,
        shards: [
          for (final shard in source.placement?.shards ?? const [])
            shard.instance == null
                ? shard.logicalShard
                : '${shard.logicalShard}@${shard.instance}',
        ],
      );

  /// The unsettled sagas one service reported.
  static ServiceSagas sagas(api.CompanyServiceSagas source) => ServiceSagas(
    service: source.service,
    available: source.available,
    sagas: source.sagas.map(saga).toList(),
  );

  /// One unsettled saga; a status or direction this client does not know
  /// becomes null.
  static CompanySaga saga(api.TenantSaga source) => CompanySaga(
    id: source.sagaId,
    type: source.type,
    status: _statuses[api.TenantSagaStatus.tryParse(source.status)],
    direction: _directions[api.TenantSagaDirection.tryParse(source.direction)],
    currentStep: source.currentStep,
    attempts: source.attempts,
    lastErrorCode: source.lastErrorCode,
    updatedAt: source.updatedAt,
  );

  /// The billing panel; a null summary means the company has no subscription.
  static CompanyBillingPanel billing(api.CompanyBilling source) {
    final summary = source.summary;
    return CompanyBillingPanel(
      available: source.available,
      planName: summary?.subscription.plan.name,
      subscriptionStatus: summary?.subscription.status.wireCode,
      openInvoices: summary?.openInvoices.length ?? 0,
    );
  }
}
