import 'package:contracts/contracts.dart'
    show ApiErrorException, PlatformErrorCode, ProblemDetails;
import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'company_console_repository.dart';

/// In-memory company list and console with fixed data for the demo tenants.
///
/// A company it does not know answers not found, as the API does.
final class FakeCompanyConsoleRepository implements CompanyConsoleRepository {
  /// Demo repository with the latency and failures of [_behavior], whose
  /// company list returns [pageSize] companies per page.
  FakeCompanyConsoleRepository({required this._behavior, this.pageSize = 20});

  /// Companies per page of the list.
  final int pageSize;

  final Map<String, TenantStatus> _changedStatus = {};
  final Map<String, SagaStatus> _intervened = {};
  final Map<String, CompanySaga> _started = {};
  int _moveCount = 0;

  static const List<CompanyMoveTarget> _targets = [
    CompanyMoveTarget(group: 'eu-group-1', region: 'eu-west-1'),
    CompanyMoveTarget(group: 'sa-group-1', region: 'sa-east-1'),
    CompanyMoveTarget(group: 'us-group-1', region: 'us-east-1'),
  ];

  static final List<CompanySummary> _companies = [
    CompanySummary(
      id: 't-001',
      slug: 'acme-logistica',
      name: 'Acme Logística',
      region: 'eu-west-1',
      status: TenantStatus.active,
      createdAt: DateTime.utc(2025, 3, 4),
    ),
    CompanySummary(
      id: 't-003',
      slug: 'clinica-norte',
      name: 'Clínica Norte',
      region: 'us-east-1',
      status: TenantStatus.suspended,
      createdAt: DateTime.utc(2025, 6, 18),
    ),
    CompanySummary(
      id: 't-005',
      slug: 'fintech-rio',
      name: 'Fintech Río',
      region: 'sa-east-1',
      status: TenantStatus.active,
      createdAt: DateTime.utc(2026, 1, 9),
    ),
    CompanySummary(
      id: 't-002',
      slug: 'panaderia-luna',
      name: 'Panadería Luna',
      region: 'sa-east-1',
      status: TenantStatus.active,
      createdAt: DateTime.utc(2025, 9, 1),
    ),
    CompanySummary(
      id: 't-004',
      slug: 'textiles-andes',
      name: 'Textiles Andes',
      region: 'sa-east-1',
      status: TenantStatus.provisioning,
      createdAt: DateTime.utc(2026, 11, 30),
    ),
  ];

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
  Future<CompanyPage> companies({
    String query = '',
    TenantStatus? status,
    String? after,
  }) => _behavior.respond(() {
    final needle = query.trim().toLowerCase();
    final matching = [
      for (final company in _companies.map(_current))
        if ((needle.isEmpty ||
                company.slug.contains(needle) ||
                company.name.toLowerCase().contains(needle)) &&
            (status == null || company.status == status) &&
            (after == null || company.slug.compareTo(after) > 0))
          company,
    ];
    final items = matching.take(pageSize).toList();
    return CompanyPage(
      items: items,
      nextCursor: matching.length > pageSize ? items.last.slug : null,
      partial: false,
    );
  }, operation: BackofficeOperation.listCompanies);

  @override
  Future<TenantStatus> changeStatus(
    String tenantId,
    CompanyStatusChange change, {
    required String reason,
  }) => _behavior.respond(() {
    final current = _current(_company(tenantId)).status;
    final next = switch ((change, current)) {
      (CompanyStatusChange.suspend, TenantStatus.active) =>
        TenantStatus.suspended,
      (CompanyStatusChange.reactivate, TenantStatus.suspended) =>
        TenantStatus.active,
      _ => current,
    };
    _changedStatus[tenantId] = next;
    return next;
  }, operation: BackofficeOperation.changeCompanyStatus);

  static CompanySummary _company(String tenantId) {
    final company = _companies.where((c) => c.id == tenantId).firstOrNull;
    if (company == null) {
      throw ApiErrorException(
        ProblemDetails(
          type: 'about:blank',
          title: 'Company not found',
          status: PlatformErrorCode.resourceNotFound.httpStatus,
          code: PlatformErrorCode.resourceNotFound.code,
        ),
      );
    }
    return company;
  }

  CompanySummary _current(CompanySummary company) {
    final status = _changedStatus[company.id];
    return status == null
        ? company
        : CompanySummary(
            id: company.id,
            slug: company.slug,
            name: company.name,
            region: company.region,
            status: status,
            createdAt: company.createdAt,
          );
  }

  @override
  Future<CompanyConsole> console(String tenantId) => _behavior.respond(() {
    final company = _current(_company(tenantId));
    final region = _regions[tenantId];
    final saga = _unsettledSaga(tenantId);
    return CompanyConsole(
      tenantId: tenantId,
      company: CompanyProfilePanel(
        available: true,
        name: company.name,
        slug: company.slug,
        region: company.region,
        status: company.status,
      ),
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

  @override
  Future<SagaStatus?> interveneSaga(
    String tenantId,
    String sagaId,
    SagaManualAction action, {
    required String reason,
  }) => _behavior.respond(() {
    final saga = _unsettledSaga(tenantId);
    if (saga == null || saga.id != sagaId || !_waitsForPerson(saga)) {
      throw ApiErrorException(
        ProblemDetails(
          type: 'about:blank',
          title: 'The saga no longer waits for a person',
          status: PlatformErrorCode.conflictVersionMismatch.httpStatus,
          code: PlatformErrorCode.conflictVersionMismatch.code,
        ),
      );
    }
    final next = switch (action) {
      SagaManualAction.retryStep =>
        saga.direction == SagaDirection.compensation
            ? SagaStatus.compensating
            : SagaStatus.running,
      SagaManualAction.forceCompensation => SagaStatus.compensating,
      SagaManualAction.markResolved => SagaStatus.resolved,
    };
    _intervened[sagaId] = next;
    return next;
  }, operation: BackofficeOperation.interveneCompanySaga);

  @override
  Future<List<CompanyMoveTarget>> moveTargets(String tenantId) =>
      _behavior.respond(
        () => [
          for (final target in _targets)
            if (target.region != _regions[tenantId]) target,
        ],
        operation: BackofficeOperation.companyMoveTargets,
      );

  @override
  Future<String> move(
    String tenantId,
    String targetGroup, {
    required String reason,
  }) => _behavior.respond(() {
    final target = _targets.where((t) => t.group == targetGroup).firstOrNull;
    if (target == null || target.region == _regions[tenantId]) {
      throw ApiErrorException(
        ProblemDetails(
          type: 'about:blank',
          title: 'The shard group is not a target',
          status: PlatformErrorCode.validationInvalidInput.httpStatus,
          code: PlatformErrorCode.validationInvalidInput.code,
        ),
      );
    }
    if (!_regions.containsKey(tenantId) || _unsettledSaga(tenantId) != null) {
      throw ApiErrorException(
        ProblemDetails(
          type: 'about:blank',
          title: 'The company cannot move now',
          status: PlatformErrorCode.conflictVersionMismatch.httpStatus,
          code: PlatformErrorCode.conflictVersionMismatch.code,
        ),
      );
    }
    _moveCount++;
    final saga = CompanySaga(
      id: 'demo-move-$_moveCount',
      type: 'tenant-move',
      status: SagaStatus.running,
      direction: SagaDirection.forward,
      currentStep: 0,
      attempts: 1,
      updatedAt: _behavior.now().toUtc(),
    );
    _started[tenantId] = saga;
    return saga.id;
  }, operation: BackofficeOperation.moveCompany);

  @override
  Future<String> close(String tenantId, {required String reason}) =>
      _behavior.respond(() {
        if (_current(_company(tenantId)).status != TenantStatus.suspended) {
          throw ApiErrorException(
            ProblemDetails(
              type: 'about:blank',
              title: 'Only a suspended company closes',
              status: PlatformErrorCode.conflictVersionMismatch.httpStatus,
              code: PlatformErrorCode.conflictVersionMismatch.code,
            ),
          );
        }
        _changedStatus[tenantId] = TenantStatus.deleting;
        final saga = CompanySaga(
          id: 'demo-delete-$tenantId',
          type: 'delete-tenant',
          status: SagaStatus.running,
          direction: SagaDirection.forward,
          currentStep: 0,
          attempts: 1,
          updatedAt: _behavior.now().toUtc(),
        );
        _started[tenantId] = saga;
        return saga.id;
      }, operation: BackofficeOperation.closeCompany);

  CompanySaga? _unsettledSaga(String tenantId) {
    final moving = _started[tenantId];
    if (moving != null) return moving;
    final saga = _sagas[tenantId];
    if (saga == null) return null;
    final status = _intervened[saga.id];
    if (status == null) return saga;
    if (status == SagaStatus.resolved) return null;
    return saga.withStatus(status);
  }

  static bool _waitsForPerson(CompanySaga saga) =>
      saga.status == SagaStatus.requiresIntervention ||
      saga.status == SagaStatus.compensationFailed;
}
