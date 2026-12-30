import 'package:shell_core/shell_core.dart';

import '../shared/types/backoffice_types.dart';

/// The counts of the backoffice overview.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class OverviewRepository implements ScopedResource {
  /// Counts for the overview cards.
  Future<BackofficeOverview> overview();
}
