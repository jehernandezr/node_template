import 'dart:async';

import 'package:api/api.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_notifications/src/data/notifications_stream.dart';
import 'package:mf_notifications/src/data/sse_notifications_stream.dart';
import 'package:mf_notifications/src/shared/constants/notifications_api.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/notification_fixtures.dart';
import '../utils/scripted_event_stream_client.dart';

void main() {
  late ScriptedEventStreamClient server;
  late SseNotificationsStream stream;
  late List<NotificationFrame> frames;
  late StreamSubscription<NotificationFrame> subscription;

  setUp(() {
    server = ScriptedEventStreamClient();
    stream = SseNotificationsStream(
      client: ScriptedApi.client(ScriptedTransport()),
      httpClient: server,
      reconnectDelay: Duration.zero,
      maxReconnectDelay: Duration.zero,
    );
    frames = [];
  });

  tearDown(() => stream.close());

  void listen() => subscription = stream.frames.listen(frames.add);

  List<String> arrived() => [
    for (final frame in frames)
      if (frame is NotificationArrived) frame.notification.id,
  ];

  test('opens the stream of the user with the session token', () async {
    final first = server.connection();
    listen();
    await server.opening(1);

    first
      ..frame('notification', NotificationFixtures.json(1), id: '1-0')
      ..frame('unread-count', {'count': 3}, id: '1-1');
    await pumpEventQueue();

    final request = first.request!;
    expect(
      request.url.toString(),
      'https://api.example.test/v1/notifications/stream',
    );
    expect(request.headers['authorization'], 'Bearer test-session');
    expect(request.headers['accept'], 'text/event-stream');
    expect(request.headers.containsKey('last-event-id'), isFalse);
    expect(arrived(), [NotificationFixtures.id(1)]);
    expect(
      frames.whereType<UnreadCountReported>().map((frame) => frame.count),
      [3],
    );
  });

  test(
    'reconnects with Last-Event-ID and neither loses nor repeats a notice',
    () async {
      final first = server.connection();
      final second = server.connection();
      listen();
      await server.opening(1);

      first.frame('notification', NotificationFixtures.json(1), id: '1-0');
      await pumpEventQueue();
      await first.drop();
      await server.opening(2);
      second
        ..frame('notification', NotificationFixtures.json(1), id: '1-0')
        ..frame('notification', NotificationFixtures.json(2), id: '2-0');
      await pumpEventQueue();

      expect(second.request!.headers['last-event-id'], '1-0');
      expect(arrived(), [
        NotificationFixtures.id(1),
        NotificationFixtures.id(2),
      ]);
      expect(frames.whereType<StreamDisconnected>(), hasLength(1));
    },
  );

  test('retries a refused connection and a broken one', () async {
    server.refusal(503);
    final second = server.connection();
    final third = server.connection();
    listen();

    await server.opening(2);
    second.fail();
    await server.opening(3);
    third.frame('notification', NotificationFixtures.json(5), id: '5-0');
    await pumpEventQueue();

    expect(frames.whereType<StreamDisconnected>(), hasLength(2));
    expect(arrived(), [NotificationFixtures.id(5)]);
  });

  group('a refused session', () {
    late SseNotificationsStream refreshing;
    late List<NotificationFrame> seen;
    late String token;
    late int refreshes;

    setUp(() {
      token = 'expired-session';
      refreshes = 0;
      seen = [];
      refreshing = SseNotificationsStream(
        client: ApiClient(
          transport: ScriptedTransport(),
          baseUri: ScriptedApi.baseUri,
          accessToken: () async => token,
          sessionRefresh: SessionRefreshPolicy(
            appliesTo: (_) => true,
            refresh: () async {
              refreshes++;
              token = 'renewed-session';
            },
          ),
        ),
        httpClient: server,
        reconnectDelay: Duration.zero,
        maxReconnectDelay: Duration.zero,
      );
    });

    tearDown(() => refreshing.close());

    test('refreshes the session once on 401 and reconnects with the new '
        'token', () async {
      server.refusal(401);
      final second = server.connection();
      refreshing.frames.listen(seen.add);

      await server.opening(2);

      expect(refreshes, 1);
      expect(
        second.request!.headers['authorization'],
        'Bearer renewed-session',
      );
      expect(seen.whereType<StreamSessionEnded>(), isEmpty);
    });

    test('stops on a second 401 and reports the session ended', () async {
      server
        ..refusal(401)
        ..refusal(401)
        ..connection();
      refreshing.frames.listen(seen.add);

      await server.opening(2);
      await pumpEventQueue();

      expect(refreshes, 1);
      expect(server.opened, hasLength(2));
      expect(seen.whereType<StreamSessionEnded>(), hasLength(1));
    });

    test('stops at once on 403 without refreshing', () async {
      server
        ..refusal(403)
        ..connection();
      refreshing.frames.listen(seen.add);

      await server.opening(1);
      await pumpEventQueue();

      expect(refreshes, 0);
      expect(server.opened, hasLength(1));
      expect(seen.whereType<StreamSessionEnded>(), hasLength(1));
    });
  });

  test('stops reconnecting once the session is closed', () async {
    final first = server.connection();
    server.connection();
    listen();
    await server.opening(1);

    first.frame('session-closed', {'sessionId': 'all'}, id: '9-0');
    await pumpEventQueue();
    await first.drop();
    await pumpEventQueue();

    expect(server.opened, hasLength(1));
  });

  group('idle limit', () {
    late SseNotificationsStream idle;
    late List<NotificationFrame> idleFrames;

    void listenInFakeTime() {
      idle = SseNotificationsStream(
        client: ScriptedApi.client(ScriptedTransport()),
        httpClient: server,
        reconnectDelay: Duration.zero,
        maxReconnectDelay: Duration.zero,
      );
      idleFrames = [];
      idle.frames.listen(idleFrames.add);
    }

    testWidgets(
      'reconnects with Last-Event-ID after the limit without a line',
      (tester) async {
        final first = server.connection();
        final second = server.connection();
        listenInFakeTime();
        await server.opening(1);

        first.frame('notification', NotificationFixtures.json(1), id: '1-0');
        await tester.pump(
          NotificationsApi.idleTimeout - const Duration(seconds: 1),
        );
        first.write(': heartbeat\n\n');
        await tester.pump(
          NotificationsApi.idleTimeout - const Duration(seconds: 1),
        );
        expect(server.opened, hasLength(1));

        await tester.pump(const Duration(seconds: 1));
        await tester.pump();

        expect(first.isCancelled, isTrue);
        expect(server.opened, hasLength(2));
        expect(second.request!.headers['last-event-id'], '1-0');
        expect(idleFrames.whereType<StreamDisconnected>(), hasLength(1));
        unawaited(idle.close());
        await tester.pump();
      },
    );

    testWidgets('starts a fresh silence limit when the headers arrive late', (
      tester,
    ) async {
      const margin = Duration(seconds: 1);
      server.slowHeaders(NotificationsApi.idleTimeout - margin);
      server.connection();
      listenInFakeTime();
      await server.opening(1);

      await tester.pump(NotificationsApi.idleTimeout - margin);
      await tester.pump(NotificationsApi.idleTimeout - margin);
      expect(server.opened, hasLength(1));

      await tester.pump(margin);
      await tester.pump();

      expect(server.opened, hasLength(2));
      expect(idleFrames.whereType<StreamDisconnected>(), hasLength(1));
      unawaited(idle.close());
      await tester.pump();
    });

    testWidgets('reconnects when the server never answers the request', (
      tester,
    ) async {
      server.silence();
      server.connection();
      listenInFakeTime();
      await server.opening(1);

      await tester.pump(NotificationsApi.idleTimeout);
      await tester.pump();

      expect(server.opened, hasLength(2));
      expect(idleFrames.whereType<StreamDisconnected>(), hasLength(1));
      unawaited(idle.close());
      await tester.pump();
    });
  });

  test(
    'drops frames that break the contract or that it does not know',
    () async {
      final first = server.connection();
      listen();
      await server.opening(1);

      first
        ..frame('notification', {'id': 'not-a-notification'}, id: '1-0')
        ..frame('unread-count', {'count': -1}, id: '1-1')
        ..frame('presence', {'online': true}, id: '1-2')
        ..write('event: notification\ndata: not json\n\n');
      await pumpEventQueue();

      expect(frames, isEmpty);
    },
  );

  test(
    'close stops reading, releases the client and ends the frames',
    () async {
      final first = server.connection();
      var ended = false;
      subscription = stream.frames.listen(
        frames.add,
        onDone: () => ended = true,
      );
      await server.opening(1);

      await stream.close();

      expect(first.isCancelled, isTrue);
      expect(server.isClosed, isTrue);
      expect(ended, isTrue);
      await subscription.cancel();
    },
  );
}
