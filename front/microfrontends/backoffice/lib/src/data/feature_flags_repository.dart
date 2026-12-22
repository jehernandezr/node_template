import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// The feature flag rules of each service the backoffice API reaches.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class FeatureFlagsRepository implements ScopedResource {
  /// The services whose flags the backoffice reads.
  static const List<String> services = [
    'identity',
    'billing',
    'notifications',
    'reports',
    'tasks',
    'sagas',
    'files',
    'agreements',
    'backoffice-api',
  ];

  /// The rules of [service].
  Future<ServiceFlags> flags(String service);

  /// Stores [rule] in [service] with the operator's [reason], which the API
  /// logs.
  Future<FlagChange> put(
    String service,
    FlagRuleView rule, {
    required String reason,
  });

  /// Removes the stored rule of [flag] in [service] with the operator's
  /// [reason]; its configured rule, if any, applies again.
  Future<FlagChange> remove(
    String service,
    String flag, {
    required String reason,
  });
}
