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
  static Widget overview(MicrofrontendScope scope) => _localized(
    OverviewScreen(repository: scope.repository(BackofficeData.overview)),
  );

  /// Company list.
  static Widget tenants(MicrofrontendScope scope) => _localized(
    TenantsScreen(repository: scope.repository(CompanyConsoleData.repository)),
  );

  /// Page of the company [tenantId] in live mode: its console.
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

  /// Saga list.
  static Widget sagas(MicrofrontendScope scope) => _localized(
    SagasScreen(repository: scope.repository(BackofficeData.sagas)),
  );

  /// Detail of the saga [sagaId].
  static Widget sagaDetail(MicrofrontendScope scope, String sagaId) =>
      _localized(
        SagaDetailScreen(
          sagaId: sagaId,
          repository: scope.repository(BackofficeData.sagas),
        ),
      );

  /// Dead-letter queues, with the messages of [queue] when it is not null.
  /// The key makes a change of queue build a new screen.
  static Widget dlq(MicrofrontendScope scope, {String? queue}) => _localized(
    DlqScreen(
      key: ValueKey('dlq:${queue ?? ''}'),
      queue: queue,
      repository: scope.repository(BackofficeData.deadLetters),
    ),
  );

  /// Scheduled jobs of every service, with the runs of [job] of [service]
  /// when both are given. The key makes a change of job build a new screen.
  static Widget jobs(
    MicrofrontendScope scope, {
    String? service,
    String? job,
  }) => _localized(
    JobsScreen(
      key: ValueKey('jobs:${service ?? ''}/${job ?? ''}'),
      service: service,
      job: job,
      repository: scope.repository(ScheduledJobsData.repository),
    ),
  );

  /// Long jobs of [service], or only the service picker when it is null.
  /// The key makes a change of service build a new screen.
  static Widget longJobs(MicrofrontendScope scope, {String? service}) =>
      _localized(
        LongJobsScreen(
          key: ValueKey('long-jobs:${service ?? ''}'),
          service: service,
          repository: scope.repository(ScheduledJobsData.repository),
        ),
      );

  /// Feature flag rules of [service], or only the service picker when it is
  /// null. The key makes a change of service build a new
  /// screen.
  static Widget flags(MicrofrontendScope scope, {String? service}) =>
      _localized(
        FlagsScreen(
          key: ValueKey('flags:${service ?? ''}'),
          service: service,
          repository: scope.repository(FeatureFlagsData.repository),
        ),
      );

  /// Agreements and their versions.
  static Widget agreements(MicrofrontendScope scope) => _localized(
    AgreementsScreen(repository: scope.repository(AgreementsData.repository)),
  );

  /// Open reconciliation exceptions of every service.
  static Widget reconciliation(MicrofrontendScope scope) => _localized(
    ReconciliationScreen(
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
