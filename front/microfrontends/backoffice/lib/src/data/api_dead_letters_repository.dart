import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import '../shared/types/backoffice_types.dart';
import 'dead_letters_repository.dart';

/// [DeadLettersRepository] over the backoffice API: SQS dead-letter queues
/// when the region runs on AWS, none otherwise. A message without an error
/// shows its error code instead.
final class ApiDeadLettersRepository implements DeadLettersRepository {
  /// Repository over the backoffice API through [_client].
  ApiDeadLettersRepository({required this._client});

  final ApiClient _client;

  @override
  void dispose() {}

  @override
  Future<List<DeadLetterQueue>> deadLetterQueues() async {
    final result = await _client.send(
      api.BackofficeApiRoutes.listDeadLetterQueues,
      const api.Empty(),
    );
    return [
      for (final queue in result.queues)
        DeadLetterQueue(name: queue.queue, messageCount: queue.messages),
    ];
  }

  @override
  Future<List<DeadLetterMessage>> deadLetterMessages(String queue) async {
    final api.DeadLetteredMessages result;
    try {
      result = await _client.send(
        api.BackofficeApiRoutes.listDeadLetteredMessages,
        api.DeadLetterQueueRequest(queue: queue),
      );
    } on api.ApiErrorException catch (error) {
      if (error.problem.code == api.PlatformErrorCode.resourceNotFound.code) {
        return const [];
      }
      rethrow;
    }
    return [
      for (final message in result.messages)
        DeadLetterMessage(
          id: message.messageId,
          type: message.type,
          firstError: message.error ?? message.errorCode,
          receiveCount: message.receiveCount,
          sentAt: message.sentAt,
        ),
    ];
  }

  @override
  Future<int> redrive(String queue, {required String reason}) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.redriveDeadLetterQueue,
      api.RedriveDeadLetterQueueRequest(queue: queue, reason: reason),
    );
    return result.moved;
  }
}
