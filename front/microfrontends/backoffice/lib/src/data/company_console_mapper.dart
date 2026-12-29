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
    api.TenantSagaStatus.resolved: SagaStatus.resolved,
  };

  static const Map<api.TenantSagaDirection, SagaDirection> _directions = {
    api.TenantSagaDirection.forward: SagaDirection.forward,
    api.TenantSagaDirection.compensate: SagaDirection.compensation,
  };

  /// The saga intervention the API runs for [action].
  static api.SagaIntervention intervention(SagaManualAction action) =>
      switch (action) {
        SagaManualAction.retryStep => api.SagaIntervention.retry,
        SagaManualAction.forceCompensation => api.SagaIntervention.compensate,
        SagaManualAction.markResolved => api.SagaIntervention.resolve,
      };

  /// The status of a saga after an intervention, or null when unknown.
  static SagaStatus? interventionStatus(api.SagaStatus status) =>
      sagaStatus(status.wireCode);

  /// The saga status of the wire code [code], or null when unknown.
  static SagaStatus? sagaStatus(String code) =>
      _statuses[api.TenantSagaStatus.tryParse(code)];

  /// The saga direction of the wire code [code], or null when unknown.
  static SagaDirection? sagaDirection(String code) =>
      _directions[api.TenantSagaDirection.tryParse(code)];

  /// The page of companies of [page].
  static CompanyPage page(api.CompanyPage page) => CompanyPage(
    items: [
      for (final item in page.items)
        CompanySummary(
          id: item.id,
          slug: item.slug,
          name: item.name,
          region: item.region,
          status: status(item.status),
          createdAt: item.createdAt,
        ),
    ],
    nextCursor: page.nextCursor,
    partial: page.partial,
  );

  /// The screen status of the API lifecycle [lifecycle].
  static TenantStatus status(api.TenantLifecycle lifecycle) =>
      switch (lifecycle) {
        api.TenantLifecycle.provisioning => TenantStatus.provisioning,
        api.TenantLifecycle.active => TenantStatus.active,
        api.TenantLifecycle.suspended => TenantStatus.suspended,
        api.TenantLifecycle.deleting => TenantStatus.deleting,
      };

  /// The API lifecycle of the screen status [status].
  static api.TenantLifecycle lifecycle(TenantStatus status) => switch (status) {
    TenantStatus.provisioning => api.TenantLifecycle.provisioning,
    TenantStatus.active => api.TenantLifecycle.active,
    TenantStatus.suspended => api.TenantLifecycle.suspended,
    TenantStatus.deleting => api.TenantLifecycle.deleting,
  };

  /// The console of [console], keeping each panel null when the API left it
  /// out.
  static CompanyConsole console(api.CompanyConsole console) => CompanyConsole(
    tenantId: console.tenantId,
    company: profile(console.company),
    placements: console.placements?.map(placement).toList(),
    sagas: console.sagas?.map(sagas).toList(),
    billing: switch (console.billing) {
      final api.CompanyBilling billing => CompanyConsoleMapper.billing(billing),
      null => null,
    },
  );

  /// The company as identity reported it.
  static CompanyProfilePanel profile(api.CompanyProfile source) {
    final tenant = source.tenant;
    return CompanyProfilePanel(
      available: source.available,
      name: tenant?.name,
      slug: tenant?.slug,
      region: tenant?.region,
      status: tenant == null ? null : status(tenant.status),
    );
  }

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
    status: sagaStatus(source.status),
    direction: sagaDirection(source.direction),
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
