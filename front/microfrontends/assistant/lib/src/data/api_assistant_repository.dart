import 'dart:async';

import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import '../shared/enums/assistant_role.dart';
import '../shared/types/assistant_types.dart';
import 'assistant_repository.dart';

/// [AssistantRepository] over the tasks assistant API.
///
/// The server keeps no conversations: they live in this repository, so they
/// last as long as the identity's scope. Each question carries the newest
/// earlier exchanges of its conversation as history, and only a finished
/// answer joins that history. [ask] streams the text as the model writes
/// it, every turn of it, and then the tasks the answer cites; an API that
/// cannot stream, such as one on Lambda, gives the whole answer as one chunk.
final class ApiAssistantRepository implements AssistantRepository {
  /// Repository over the assistant API through [_client].
  ApiAssistantRepository({required this._client});

  final ApiClient _client;
  final List<_LocalConversation> _conversations = [];
  final Set<StreamController<AssistantChunk>> _active = {};
  int _nextId = 1;
  bool _disposed = false;

  @override
  Future<List<Conversation>> listConversations() async => [
    for (final conversation in _conversations.reversed) conversation.summary,
  ];

  @override
  Future<Conversation> createConversation() async {
    final conversation = _LocalConversation('local-${_nextId++}');
    _conversations.add(conversation);
    return conversation.summary;
  }

  @override
  Future<List<ChatMessage>> loadMessages(String conversationId) async =>
      List.unmodifiable(_find(conversationId)?.messages ?? const []);

  @override
  Stream<AssistantChunk> ask(String conversationId, String message) {
    if (_disposed) return const Stream.empty();
    final conversation = _find(conversationId);
    late final StreamController<AssistantChunk> out;
    out = StreamController<AssistantChunk>(
      onListen: () => unawaited(_answer(conversation, message, out)),
      onCancel: () => _active.remove(out),
    );
    _active.add(out);
    return out.stream;
  }

  /// Ends every answer in progress; their responses are dropped.
  @override
  void dispose() {
    _disposed = true;
    for (final out in _active.toList()) {
      unawaited(out.close());
    }
    _active.clear();
    _conversations.clear();
  }

  Future<void> _answer(
    _LocalConversation? conversation,
    String question,
    StreamController<AssistantChunk> out,
  ) async {
    try {
      var streamed = false;
      final events = _client.stream(
        api.TasksRoutes.askAssistant,
        api.AskAssistantRequest(
          question: question,
          history: conversation?.history(api.TasksLimits.historyMax),
        ),
      );
      await for (final event in events) {
        if (!_active.contains(out)) return;
        switch (event) {
          case RouteProgress(:final api.AssistantTextDelta event):
            streamed = true;
            out.add(AssistantTextChunk(event.text));
          case RouteProgress():
            break;
          case RouteResult(:final response):
            final citations = [
              for (final task in response.tasks)
                Citation(title: task.title, sourceId: task.id),
            ];
            conversation?.record(question, response.answer, citations);
            if (!streamed) out.add(AssistantTextChunk(response.answer));
            out.add(AssistantFinalChunk(citations: citations));
        }
      }
    } on Object catch (error, stack) {
      if (_active.contains(out)) out.addError(error, stack);
    } finally {
      _active.remove(out);
      unawaited(out.close());
    }
  }

  _LocalConversation? _find(String id) =>
      _conversations.where((c) => c.id == id).firstOrNull;
}

final class _LocalConversation {
  _LocalConversation(this.id);

  static const int _titleMax = 60;

  final String id;
  final List<ChatMessage> messages = [];
  final List<api.AssistantExchange> _exchanges = [];

  Conversation get summary => Conversation(
    id: id,
    title: switch (_exchanges.firstOrNull?.question) {
      null => '',
      final q when q.length > _titleMax => '${q.substring(0, _titleMax)}…',
      final q => q,
    },
    lastMessage: _exchanges.lastOrNull?.answer,
  );

  List<api.AssistantExchange>? history(int max) => _exchanges.isEmpty
      ? null
      : _exchanges.sublist(
          _exchanges.length > max ? _exchanges.length - max : 0,
        );

  void record(String question, String answer, List<Citation> citations) {
    final turn = _exchanges.length;
    _exchanges.add(api.AssistantExchange(question: question, answer: answer));
    messages
      ..add(
        ChatMessage(id: '$id-q$turn', role: AssistantRole.user, text: question),
      )
      ..add(
        ChatMessage(
          id: '$id-a$turn',
          role: AssistantRole.assistant,
          text: answer,
          citations: citations,
        ),
      );
  }
}
