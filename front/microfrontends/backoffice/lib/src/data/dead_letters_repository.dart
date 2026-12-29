import 'package:shell_core/shell_core.dart';

import '../shared/types/backoffice_types.dart';

/// The dead-letter queues of the region and the redrive of one.
///
/// One instance per identity: the [MicrofrontendScope] creates it and calls
/// [dispose] when the identity changes.
abstract interface class DeadLettersRepository implements ScopedResource {
  /// All dead-letter queues with their message counts.
  Future<List<DeadLetterQueue>> deadLetterQueues();

  /// The first messages held in [queue]; empty when the queue does not exist.
  Future<List<DeadLetterMessage>> deadLetterMessages(String queue);

  /// Moves every message of [queue] back to its source queue, giving
  /// [reason] for the log. Returns the count moved.
  ///
  /// Throws an `ApiErrorException` with `PLATFORM.VALIDATION.REQUIRED` when
  /// [reason] is blank and `PLATFORM.RESOURCE.NOT_FOUND` when the queue does
  /// not exist.
  Future<int> redrive(String queue, {required String reason});
}
