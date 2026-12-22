import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// The scheduled jobs of every service the backoffice API reaches.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class ScheduledJobsRepository implements ScopedResource {
  /// The jobs of every service with their latest run.
  Future<List<ServiceJobs>> services();

  /// The latest runs of [job] of [service], newest first.
  Future<List<JobRun>> runs(String service, String job);

  /// Starts a manual run of [job] of [service] with the operator's [reason],
  /// which the API logs. It does not wait for the run.
  Future<JobRunStart> run(String service, String job, {required String reason});
}
