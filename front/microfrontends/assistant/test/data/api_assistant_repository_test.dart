import 'dart:convert';

import 'package:contracts/contracts.dart' as api;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_assistant/src/data/api_assistant_repository.dart';
import 'package:mf_assistant/src/shared/enums/assistant_role.dart';
import 'package:mf_assistant/src/shared/types/assistant_types.dart';
import 'package:test_utils/test_utils.dart';

const _taskId = '0193f1c2-0000-7000-8000-000000000001';

void main() {
  late ScriptedTransport transport;
  late ApiAssistantRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiAssistantRepository(client: ScriptedApi.client(transport));
  });

  Map<String, Object?> answer(String text) => {
    'answer': text,
    'tasks': [
      {'id': _taskId, 'title': 'Preparar la reunión'},
    ],
  };

  group(ApiAssistantRepository, () {
    test(
      'answers with the cited tasks and sends the earlier exchanges',
      () async {
        transport
          ..json(200, answer('Preparar la reunión.'))
          ..json(200, answer('Mañana.'));
        final conversation = await repository.createConversation();

        final first = await repository
            .ask(conversation.id, 'Qué tengo?')
            .toList();
        await repository.ask(conversation.id, 'Cuándo vence?').toList();

        expect(
          first.whereType<AssistantTextChunk>().single.text,
          'Preparar la reunión.',
        );
        final last = first.whereType<AssistantFinalChunk>().single;
        expect(last.citations.single.sourceId, _taskId);
        expect(last.usage, isNull);
        expect(jsonDecode(transport.requests[1].body as String), {
          'question': 'Cuándo vence?',
          'history': [
            {'question': 'Qué tengo?', 'answer': 'Preparar la reunión.'},
          ],
        });
      },
    );

    test(
      'streams the text as it arrives and records the final answer',
      () async {
        transport.events([
          ('message', {'text': 'Preparar '}),
          ('message', {'text': 'la reunión.'}),
          ('result', answer('Preparar la reunión.')),
        ]);
        final conversation = await repository.createConversation();

        final chunks = await repository
            .ask(conversation.id, 'Qué tengo?')
            .toList();

        expect(
          transport.requests.single.headers['accept'],
          startsWith('text/event-stream'),
        );
        expect(
          [for (final c in chunks.whereType<AssistantTextChunk>()) c.text],
          ['Preparar ', 'la reunión.'],
        );
        expect(chunks.last, isA<AssistantFinalChunk>());
        final messages = await repository.loadMessages(conversation.id);
        expect(messages.last.text, 'Preparar la reunión.');
      },
    );

    test('keeps the conversations and their messages in memory', () async {
      transport.json(200, answer('Preparar la reunión.'));
      final conversation = await repository.createConversation();
      expect(conversation.title, isEmpty);

      await repository.ask(conversation.id, 'Qué tengo?').toList();

      final listed = (await repository.listConversations()).single;
      expect(listed.title, 'Qué tengo?');
      expect(listed.lastMessage, 'Preparar la reunión.');
      final messages = await repository.loadMessages(conversation.id);
      expect(messages.map((m) => m.role), [
        AssistantRole.user,
        AssistantRole.assistant,
      ]);
      expect(messages.last.citations, hasLength(1));
    });

    test('a failed answer is an API error and joins no history', () async {
      transport
        ..problem(
          api.ProblemDetails(
            type: 'about:blank',
            title: 'Quota exceeded',
            status: api.BillingErrorCode.quotaExceeded.httpStatus,
            code: api.BillingErrorCode.quotaExceeded.code,
            traceId: 'trace-1',
          ),
        )
        ..json(200, answer('Hola.'));
      final conversation = await repository.createConversation();

      await expectLater(
        repository.ask(conversation.id, 'Hola').toList(),
        throwsA(isA<api.ApiErrorException>()),
      );
      await repository.ask(conversation.id, 'Hola').toList();

      expect(
        (jsonDecode(transport.requests[1].body as String) as Map)['history'],
        isNull,
      );
    });

    test(
      'dispose ends the answers in progress and forgets everything',
      () async {
        transport.json(200, answer('Tarde.'));
        final conversation = await repository.createConversation();
        final chunks = repository.ask(conversation.id, 'Hola').toList();

        repository.dispose();

        expect(await chunks, isEmpty);
        expect(await repository.listConversations(), isEmpty);
        expect(await repository.ask(conversation.id, 'Hola').toList(), isEmpty);
      },
    );
  });
}
