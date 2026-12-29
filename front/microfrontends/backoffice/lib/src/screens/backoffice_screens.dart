import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';

import '../data/backoffice_data.dart';
import '../data/backoffice_repository.dart';
import '../data/company_console_data.dart';
import '../l10n/generated/backoffice_localizations.dart';
import 'company_screen.dart';
import '../data/agreements_data.dart';
import '../data/feature_flags_data.dart';
import '../data/reconciliation_data.dart';
import '../data/scheduled_jobs_data.dart';
import 'agreements_screen.dart';
import 'dlq_screen.dart';
import 'flags_screen.dart';
import 'jobs_screen.dart';
import 'long_jobs_screen.dart';
import 'overview_screen.dart';
import 'reconciliation_screen.dart';
import 'saga_detail_screen.dart';
import 'sagas_screen.dart';
import 'tenant_detail_screen.dart';
import 'tenants_screen.dart';

/// Entry points of the manifest's screens. Each one builds the screen with the
/// repository of the identity of the scope, inside the backoffice
/// localizations (the shell does not register them: they travel in the
/// deferred chunk).
abstract final class BackofficeScreens {
  /// Overview cards.
  static Widget overview(MicrofrontendScope scope) =>
      _localized(OverviewScreen(repository: _repository(scope)));

  /// Company list.
  static Widget tenants(MicrofrontendScope scope) => _localized(
    TenantsScreen(repository: scope.repository(CompanyConsoleData.repository)),
  );

  /// Company list of live mode, without the section navigation.
  static Widget liveTenants(MicrofrontendScope scope) => _localized(
    TenantsScreen(
      repository: scope.repository(CompanyConsoleData.repository),
      showSections: false,
    ),
  );

  /// Page of the company [tenantId] in live mode.
  static Widget company(MicrofrontendScope scope, String tenantId) =>
      _localized(
        CompanyScreen(
          tenantId: tenantId,
          repository: scope.repository(CompanyConsoleData.repository),
        ),
      );

  /// Detail of the tenant [tenantId].
  static Widget tenantDetail(MicrofrontendScope scope, String tenantId) =>
      _localized(
        TenantDetailScreen(
          tenantId: tenantId,
          repository: _repository(scope),
          consoleRepository: scope.repository(CompanyConsoleData.repository),
        ),
      );

  /// Saga list. [live] hides the section navigation.
  static Widget sagas(MicrofrontendScope scope, {bool live = false}) =>
      _localized(
        SagasScreen(
          showSections: !live,
          repository: scope.repository(BackofficeData.sagas),
        ),
      );

  /// Detail of the saga [sagaId]. [live] hides the section navigation.
  static Widget sagaDetail(
    MicrofrontendScope scope,
    String sagaId, {
    bool live = false,
  }) => _localized(
    SagaDetailScreen(
      sagaId: sagaId,
      showSections: !live,
      repository: scope.repository(BackofficeData.sagas),
    ),
  );

  /// Dead-letter queues, with the messages of [queue] when it is not null.
  /// [live] hides the section navigation. The key makes a change of queue
  /// build a new screen.
  static Widget dlq(
    MicrofrontendScope scope, {
    String? queue,
    bool live = false,
  }) => _localized(
    DlqScreen(
      key: ValueKey('dlq:${queue ?? ''}'),
      queue: queue,
      showSections: !live,
      repository: scope.repository(BackofficeData.deadLetters),
    ),
  );

  /// Scheduled jobs of every service, with the runs of [job] of [service]
  /// when both are given. [live] hides the section navigation, as the live
  /// company list does. The key makes a change of job build a new screen.
  static Widget jobs(
    MicrofrontendScope scope, {
    String? service,
    String? job,
    bool live = false,
  }) => _localized(
    JobsScreen(
      key: ValueKey('jobs:${service ?? ''}/${job ?? ''}'),
      service: service,
      job: job,
      showSections: !live,
      repository: scope.repository(ScheduledJobsData.repository),
    ),
  );

  /// Long jobs of [service], or only the service picker when it is null.
  /// [live] hides the section navigation. The key makes a change of service
  /// build a new screen.
  static Widget longJobs(
    MicrofrontendScope scope, {
    String? service,
    bool live = false,
  }) => _localized(
    LongJobsScreen(
      key: ValueKey('long-jobs:${service ?? ''}'),
      service: service,
      showSections: !live,
      repository: scope.repository(ScheduledJobsData.repository),
    ),
  );

  /// Feature flag rules of [service], or only the service picker when it is
  /// null. [live] hides the section navigation. The key makes a change of
  /// service build a new screen.
  static Widget flags(
    MicrofrontendScope scope, {
    String? service,
    bool live = false,
  }) => _localized(
    FlagsScreen(
      key: ValueKey('flags:${service ?? ''}'),
      service: service,
      showSections: !live,
      repository: scope.repository(FeatureFlagsData.repository),
    ),
  );

  /// Agreements and their versions. [live] hides the section navigation.
  static Widget agreements(MicrofrontendScope scope, {bool live = false}) =>
      _localized(
        AgreementsScreen(
          showSections: !live,
          repository: scope.repository(AgreementsData.repository),
        ),
      );

  /// Open reconciliation exceptions of every service. [live] hides the
  /// section navigation.
  static Widget reconciliation(MicrofrontendScope scope, {bool live = false}) =>
      _localized(
        ReconciliationScreen(
          showSections: !live,
          repository: scope.repository(ReconciliationData.repository),
        ),
      );

  static BackofficeRepository _repository(MicrofrontendScope scope) =>
      scope.repository(BackofficeData.repository);

  static Widget _localized(Widget child) => DeferredLocalizations(
    delegates: const [BackofficeLocalizations.delegate],
    child: child,
  );
}
