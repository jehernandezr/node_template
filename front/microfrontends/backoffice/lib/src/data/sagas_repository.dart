import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';

/// The unfinished sagas of the region and the manual actions on one.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class SagasRepository implements ScopedResource {
  /// Sagas, optionally filtered by [status], most recently updated first.
  Future<List<Saga>> listSagas({SagaStatus? status});

  /// The saga with [id] and its steps, or null when it does not exist.
  Future<Saga?> saga(String id);

  /// Applies [action] to [saga] with [reason].
  ///
  /// Throws an `ApiErrorException` with `PLATFORM.VALIDATION.REQUIRED` when
  /// [reason] is blank, `PLATFORM.RESOURCE.NOT_FOUND` when the saga does not
  /// exist and `PLATFORM.CONFLICT.VERSION_MISMATCH` when it no longer waits
  /// for a person.
  Future<void> applySagaAction({
    required Saga saga,
    required SagaManualAction action,
    required String reason,
  });
}
