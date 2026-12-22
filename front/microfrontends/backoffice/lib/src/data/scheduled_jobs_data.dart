import 'package:shell_core/shell_core.dart';

import 'api_scheduled_jobs_repository.dart';
import 'fake_scheduled_jobs_repository.dart';
import 'scheduled_jobs_repository.dart';

/// How the scheduled jobs repository is created: in memory in demo, over the
/// backoffice API in live.
abstract final class ScheduledJobsData {
  /// One repository per identity, created on first use and disposed with the
  /// scope.
  static final RepositoryBinding<ScheduledJobsRepository> repository =
      RepositoryBinding<ScheduledJobsRepository>(
        demo: (services) =>
            FakeScheduledJobsRepository(behavior: DemoBehavior()),
        live: (services) =>
            ApiScheduledJobsRepository(client: services.backofficeApi),
      );
}
