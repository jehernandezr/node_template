import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/api_dead_letters_repository.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  late ScriptedTransport transport;
  late ApiDeadLettersRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiDeadLettersRepository(
      client: ScriptedApi.client(transport),
    );
  });

  test('lists the queues with their counts', () async {
    transport.json(200, {
      'queues': [
        {'queue': 'billing', 'messages': 2},
      ],
    });

    final queues = await repository.deadLetterQueues();

    expect(queues.single.name, 'billing');
    expect(queues.single.messageCount, 2);
    expect(transport.requests.single.uri.path, '/v1/dead-letter-queues');
  });

  test('reads the messages, showing the error code without an error', () async {
    transport.json(200, {
      'queue': 'billing',
      'messages': [
        {
          'messageId': 'm-1',
          'type': null,
          'error': null,
          'errorCode': 'PLATFORM.DEPENDENCY.UNAVAILABLE',
          'receiveCount': 5,
          'sentAt': '2026-12-28T10:00:00.000Z',
        },
      ],
    });

    final messages = await repository.deadLetterMessages('billing');

    expect(messages.single.id, 'm-1');
    expect(messages.single.type, isNull);
    expect(messages.single.firstError, 'PLATFORM.DEPENDENCY.UNAVAILABLE');
    expect(
      transport.requests.single.uri.path,
      '/v1/dead-letter-queues/billing/messages',
    );
  });

  test('an unknown queue has no messages', () async {
    transport.problem(ProblemFixtures.notFound());

    expect(await repository.deadLetterMessages('ghost'), isEmpty);
  });

  test('redrives a queue with the reason', () async {
    transport.json(200, {'queue': 'billing', 'moved': 2});

    final moved = await repository.redrive('billing', reason: 'Back up');

    expect(moved, 2);
    expect(transport.bodyOf(0), {'reason': 'Back up'});
    expect(
      transport.requests.single.uri.path,
      '/v1/dead-letter-queues/billing/redrive',
    );
  });
}
