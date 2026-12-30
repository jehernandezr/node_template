import 'dart:convert';

import 'package:api/api.dart';
import 'package:contracts/contracts.dart';
import 'package:test/test.dart';

/// Transport that records requests and answers with [next].
class FakeTransport implements HttpTransport {
  FakeTransport([this.next = const TransportResponse(statusCode: 204)]);

  /// Answer used when [queue] is empty.
  TransportResponse next;

  /// Answers used first, in order.
  final List<TransportResponse> queue = [];
  final List<TransportRequest> requests = [];

  @override
  Future<TransportResponse> send(TransportRequest request) async {
    requests.add(request);
    return queue.isEmpty ? next : queue.removeAt(0);
  }

  @override
  void close() {}
}

/// [FakeTransport] that hands each answer's body over in [chunks].
class StreamingFakeTransport extends FakeTransport
    implements StreamingTransport {
  /// Chunks of the next streamed body.
  List<String> chunks = [];

  /// Content type of the next streamed answer.
  String type = 'text/event-stream';

  @override
  Future<StreamedTransportResponse> open(TransportRequest request) async {
    requests.add(request);
    if (queue.isNotEmpty) {
      return StreamedTransportResponse.of(queue.removeAt(0));
    }
    return StreamedTransportResponse(
      statusCode: 200,
      headers: {'content-type': type},
      body: Stream.fromIterable([for (final c in chunks) utf8.encode(c)]),
    );
  }
}

/// A route that streams its progress, built over the assistant types.
const _streamed = RouteDescriptor<AskAssistantRequest, AssistantAnswer>(
  id: 'tasks.assistant.ask',
  method: HttpMethod.post,
  path: '/v1/assistant/answers',
  pathParams: <String>[],
  requestLocation: RequestLocation.body,
  successStatus: 200,
  errors: <String>[],
  requiresAuth: true,
  permissions: <String>[],
  encodeRequest: AskAssistantRequest.encode,
  validateRequest: AskAssistantRequestSchema.validate,
  validateResponse: AssistantAnswerSchema.validateIncoming,
  decodeResponse: AssistantAnswer.fromJson,
  validateEvent: AssistantExchangeSchema.validateIncoming,
  decodeEvent: AssistantExchange.fromJson,
);

String _frame(String name, Object data) =>
    'event: $name\ndata: ${jsonEncode(data)}\n\n';

const _sessionId = '0193f1c2-0000-7000-8000-000000000000';

TransportResponse _json(int status, Object body) =>
    TransportResponse(statusCode: status, body: jsonEncode(body));

void main() {
  late FakeTransport transport;
  late ApiClient client;

  setUp(() {
    transport = FakeTransport();
    client = ApiClient(
      transport: transport,
      baseUri: Uri.parse('https://api.example.com/'),
      accessToken: () async => 'token-1',
    );
  });

  group('request validation', () {
    test('an invalid request never reaches the transport', () async {
      await expectLater(
        client.send(
          IdentityRoutes.signIn,
          const SignInRequest(email: 'not-an-email', password: ''),
        ),
        throwsA(
          isA<ContractViolationException>()
              .having((e) => e.routeId, 'routeId', 'identity.auth.sign-in')
              .having((e) => e.inResponse, 'inResponse', isFalse)
              .having(
                (e) => [for (final f in e.errors) (f.field, f.code)],
                'errors',
                [
                  ('email', PlatformErrorCode.validationInvalidFormat.code),
                  ('password', PlatformErrorCode.validationTooShort.code),
                ],
              ),
        ),
      );
      await expectLater(
        client.send(
          IdentityRoutes.revokeSession,
          const RevokeSessionRequest(sessionId: 'x'),
        ),
        throwsA(isA<ContractViolationException>()),
      );
      await expectLater(
        client.send(IdentityRoutes.listSessions, const PageQuery(limit: 0)),
        throwsA(isA<ContractViolationException>()),
      );
      expect(transport.requests, isEmpty);
    });
  });

  group('request encoding', () {
    test('POST sends the JSON body without auth on public routes', () async {
      transport.next = _json(200, {
        'status': 'authenticated',
        'tokens': {
          'accessToken': 'jwt',
          'accessExpiresAt': '2026-11-12T10:15:00.000Z',
        },
      });
      final response = await client.send(
        IdentityRoutes.signIn,
        const SignInRequest(email: 'ana@example.com', password: 'secret-value'),
      );
      expect(response.status, SignInStatus.authenticated);
      expect(
        response.tokens?.accessExpiresAt,
        DateTime.utc(2026, 11, 12, 10, 15),
      );

      final request = transport.requests.single;
      expect(request.method, 'POST');
      expect(request.uri.toString(), 'https://api.example.com/v1/auth/sign-in');
      expect(request.headers['content-type'], 'application/json');
      expect(request.headers.containsKey('authorization'), isFalse);
      expect(jsonDecode(request.body!), {
        'email': 'ana@example.com',
        'password': 'secret-value',
      });
    });

    test(
      'path params go in the path and authenticated routes send the token',
      () async {
        await client.send(
          IdentityRoutes.revokeSession,
          const RevokeSessionRequest(sessionId: _sessionId),
        );
        final request = transport.requests.single;
        expect(request.method, 'DELETE');
        expect(request.uri.path, '/v1/me/sessions/$_sessionId');
        expect(request.uri.query, isEmpty);
        expect(request.body, isNull);
        expect(request.headers['authorization'], 'Bearer token-1');
      },
    );

    test(
      'GET sends the other fields in the query and decodes the page',
      () async {
        transport.next = _json(200, {
          'items': [
            {
              'id': _sessionId,
              'deviceName': 'iPhone',
              'platform': 'ios',
              'lastSeenAt': '2026-11-12T10:00:00Z',
              'current': true,
            },
          ],
          'nextCursor': 'abc',
        });
        final page = await client.send(
          IdentityRoutes.listSessions,
          const PageQuery(limit: 10),
        );
        expect(page.items.single.platform, ClientPlatform.ios);
        expect(page.nextCursor, 'abc');
        expect(transport.requests.single.uri.queryParameters, {'limit': '10'});
      },
    );
  });

  group('responses', () {
    test('error answers become ApiErrorException with the problem', () async {
      transport.next = _json(400, {
        'type': 'https://docs.example.com/errors/IDENTITY.MFA.CODE_EXPIRED',
        'title': 'The code expired',
        'status': 400,
        'code': 'IDENTITY.MFA.CODE_EXPIRED',
        'traceId': 'trace-1',
      });
      await expectLater(
        client.send(
          IdentityRoutes.verifyMfa,
          const MfaVerifyRequest(
            mfaToken: 't',
            challengeId: '0193f1c2-0000-7000-8000-000000000000',
            code: '12345678',
          ),
        ),
        throwsA(
          isA<ApiErrorException>()
              .having(
                (e) => e.problem.code,
                'code',
                IdentityErrorCode.mfaCodeExpired.code,
              )
              .having((e) => e.problem.traceId, 'traceId', 'trace-1'),
        ),
      );
    });

    test(
      'an error without a problem document becomes INTERNAL.UNEXPECTED',
      () async {
        transport.next = const TransportResponse(
          statusCode: 502,
          body: '<html>',
        );
        await expectLater(
          client.send(IdentityRoutes.revokeOtherSessions, const Empty()),
          throwsA(
            isA<ApiErrorException>()
                .having((e) => e.problem.status, 'status', 502)
                .having(
                  (e) => e.platformCode,
                  'platformCode',
                  PlatformErrorCode.internalUnexpected,
                ),
          ),
        );
      },
    );

    test(
      'a response that breaks the contract throws ContractViolationException',
      () async {
        transport.next = _json(200, {'revoked': -2});
        await expectLater(
          client.send(IdentityRoutes.revokeOtherSessions, const Empty()),
          throwsA(
            isA<ContractViolationException>()
                .having((e) => e.inResponse, 'inResponse', isTrue)
                .having((e) => e.errors.single.field, 'field', 'revoked'),
          ),
        );
        transport.next = const TransportResponse(
          statusCode: 200,
          body: 'not json',
        );
        await expectLater(
          client.send(IdentityRoutes.revokeOtherSessions, const Empty()),
          throwsA(isA<ContractViolationException>()),
        );
      },
    );

    test(
      'a 2xx other than the route\'s success status breaks the contract',
      () async {
        transport.next = _json(200, {'revoked': 1});
        await expectLater(
          client.send(
            IdentityRoutes.revokeSession,
            const RevokeSessionRequest(sessionId: _sessionId),
          ),
          throwsA(
            isA<ContractViolationException>().having(
              (e) => e.inResponse,
              'inResponse',
              isTrue,
            ),
          ),
        );
      },
    );

    test('a route without body returns normally on 204', () async {
      await client.send(
        IdentityRoutes.revokeSession,
        const RevokeSessionRequest(sessionId: _sessionId),
      );
      expect(transport.requests, hasLength(1));
    });
  });

  group('wrong region', () {
    TransportResponse wrongRegion(String? apiBaseUrl) => _json(421, {
      'type': 'about:blank',
      'title': 'Wrong region',
      'status': 421,
      'code': PlatformErrorCode.shardingWrongRegion.code,
      'details': {'region': 'sa-east-1', 'apiBaseUrl': ?apiBaseUrl},
    });

    const page = {'items': <Object>[], 'nextCursor': null};

    test(
      'repeats the request once in the region of the tenant and stays there',
      () async {
        transport.queue
          ..add(wrongRegion('https://sa.api.example.com/base'))
          ..add(_json(200, page))
          ..add(_json(200, page));

        await client.send(IdentityRoutes.listSessions, const PageQuery());
        await client.send(IdentityRoutes.listSessions, const PageQuery());

        expect(
          [for (final request in transport.requests) request.uri.toString()],
          [
            'https://api.example.com/v1/me/sessions',
            'https://sa.api.example.com/base/v1/me/sessions',
            'https://sa.api.example.com/base/v1/me/sessions',
          ],
        );
        expect(
          transport.requests[1].headers['authorization'],
          'Bearer token-1',
        );
        expect(client.baseUri, Uri.parse('https://sa.api.example.com/base'));
      },
    );

    test('a second wrong-region answer reaches the caller', () async {
      transport.queue
        ..add(wrongRegion('https://sa.api.example.com'))
        ..add(wrongRegion('https://sa.api.example.com'));

      await expectLater(
        client.send(IdentityRoutes.listSessions, const PageQuery()),
        throwsA(
          isA<ApiErrorException>().having(
            (e) => e.problem.code,
            'code',
            PlatformErrorCode.shardingWrongRegion.code,
          ),
        ),
      );
      expect(transport.requests, hasLength(2));
    });

    for (final (label, target) in [
      ('without a URL', null),
      ('to a plain http URL from https', 'http://sa.api.example.com'),
      ('to a relative URL', '/elsewhere'),
    ]) {
      test('does not follow an answer $label', () async {
        transport.queue.add(wrongRegion(target));

        await expectLater(
          client.send(IdentityRoutes.listSessions, const PageQuery()),
          throwsA(isA<ApiErrorException>()),
        );
        expect(transport.requests, hasLength(1));
        expect(client.baseUri, Uri.parse('https://api.example.com/'));
      });
    }
  });

  group('event streams', () {
    late StreamingFakeTransport streaming;
    const question = AskAssistantRequest(question: 'Due today?');
    const answer = {'answer': 'None.', 'tasks': <Object>[]};

    setUp(() {
      streaming = StreamingFakeTransport();
      client = ApiClient(
        transport: streaming,
        baseUri: Uri.parse('https://api.example.com/'),
        accessToken: () async => 'token-1',
      );
    });

    test(
      'yields each progress event, split across chunks, then the result',
      () async {
        final events = _frame('message', {'question': 'q', 'answer': 'a'});
        streaming.chunks = [
          events.substring(0, 10),
          events.substring(10),
          _frame('result', answer),
        ];

        final yielded = await client.stream(_streamed, question).toList();

        expect(
          streaming.requests.single.headers['accept'],
          startsWith('text/event-stream'),
        );
        expect(yielded, [
          isA<RouteProgress<AssistantAnswer>>().having(
            (e) => (e.event as AssistantExchange).answer,
            'answer',
            'a',
          ),
          isA<RouteResult<AssistantAnswer>>().having(
            (e) => e.response.answer,
            'answer',
            'None.',
          ),
        ]);
      },
    );

    test('a problem event throws ApiErrorException', () async {
      streaming.chunks = [
        _frame('problem', {
          'type': 'about:blank',
          'title': 'Declined',
          'status': 422,
          'code': 'TASKS.ASSISTANT.DECLINED',
        }),
      ];

      await expectLater(
        client.stream(_streamed, question).toList(),
        throwsA(
          isA<ApiErrorException>().having(
            (e) => e.problem.code,
            'code',
            'TASKS.ASSISTANT.DECLINED',
          ),
        ),
      );
    });

    test('a stream that ends without its result breaks the contract', () async {
      streaming.chunks = [
        _frame('message', {'question': 'q', 'answer': 'a'}),
      ];

      await expectLater(
        client.stream(_streamed, question).toList(),
        throwsA(isA<ContractViolationException>()),
      );
    });

    test(
      'a JSON answer or a transport that cannot stream gives the result',
      () async {
        streaming
          ..type = 'application/json'
          ..chunks = [jsonEncode(answer)];
        final fromJson = await client.stream(_streamed, question).toList();
        transport.next = _json(200, answer);
        final plain = ApiClient(
          transport: transport,
          baseUri: Uri.parse('https://api.example.com/'),
          accessToken: () async => 'token-1',
        );
        final buffered = await plain.stream(_streamed, question).toList();

        expect(fromJson.single, isA<RouteResult<AssistantAnswer>>());
        expect(buffered.single, isA<RouteResult<AssistantAnswer>>());
      },
    );

    test('an error answer throws before any event', () async {
      streaming.queue.add(
        _json(422, {
          'type': 'about:blank',
          'title': 'Declined',
          'status': 422,
          'code': 'TASKS.ASSISTANT.DECLINED',
        }),
      );

      await expectLater(
        client.stream(_streamed, question).toList(),
        throwsA(isA<ApiErrorException>()),
      );
    });
  });

  group('session', () {
    test('a route that needs a session fails without a token and never '
        'reaches the transport', () async {
      client = ApiClient(
        transport: transport,
        baseUri: Uri.parse('https://api.example.com/'),
        accessToken: () async => null,
      );
      await expectLater(
        client.send(IdentityRoutes.revokeOtherSessions, const Empty()),
        throwsA(
          isA<ApiErrorException>().having(
            (e) => e.platformCode,
            'platformCode',
            PlatformErrorCode.authUnauthenticated,
          ),
        ),
      );
      client = ApiClient(
        transport: transport,
        baseUri: Uri.parse('https://api.example.com/'),
      );
      await expectLater(
        client.send(IdentityRoutes.revokeOtherSessions, const Empty()),
        throwsA(isA<ApiErrorException>()),
      );
      expect(transport.requests, isEmpty);
    });

    test('stale permissions refresh the session and retry once', () async {
      var token = 'token-1';
      var refreshes = 0;
      client = ApiClient(
        transport: transport,
        baseUri: Uri.parse('https://api.example.com/'),
        accessToken: () async => token,
        sessionRefresh: _staleRefresh(() async {
          refreshes++;
          token = 'token-2';
        }),
      );
      transport.queue.add(_stale());
      transport.next = _json(200, {'revoked': 2});

      final response = await client.send(
        IdentityRoutes.revokeOtherSessions,
        const Empty(),
      );

      expect(response.revoked, 2);
      expect(refreshes, 1);
      expect(
        [for (final r in transport.requests) r.headers['authorization']],
        ['Bearer token-1', 'Bearer token-2'],
      );
    });

    test(
      'call headers win over the defaults but never over the token',
      () async {
        client = ApiClient(
          transport: transport,
          baseUri: Uri.parse('https://api.example.com/'),
          accessToken: () async => 'token-1',
          defaultHeaders: const {'x-session-transport': 'cookie'},
        );
        transport.next = _json(200, {'revoked': 0});

        await client.send(
          IdentityRoutes.revokeOtherSessions,
          const Empty(),
          headers: const {
            'x-session-transport': 'bearer',
            'authorization': 'Bearer other',
          },
        );

        final headers = transport.requests.single.headers;
        expect(headers['x-session-transport'], 'bearer');
        expect(headers['authorization'], 'Bearer token-1');
      },
    );

    test('call headers go on the retry after a refresh', () async {
      client = ApiClient(
        transport: transport,
        baseUri: Uri.parse('https://api.example.com/'),
        accessToken: () async => 'token-1',
        sessionRefresh: _staleRefresh(() async {}),
      );
      transport.queue.add(_stale());
      transport.next = _json(200, {'revoked': 0});

      await client.send(
        IdentityRoutes.revokeOtherSessions,
        const Empty(),
        headers: const {'x-session-transport': 'bearer'},
      );

      expect(
        [for (final r in transport.requests) r.headers['x-session-transport']],
        ['bearer', 'bearer'],
      );
    });

    test('stale permissions twice in a row throw after one retry', () async {
      var refreshes = 0;
      client = ApiClient(
        transport: transport,
        baseUri: Uri.parse('https://api.example.com/'),
        accessToken: () async => 'token-1',
        sessionRefresh: _staleRefresh(() async => refreshes++),
      );
      transport.next = _stale();

      await expectLater(
        client.send(IdentityRoutes.revokeOtherSessions, const Empty()),
        throwsA(
          isA<ApiErrorException>().having(
            (e) => e.problem.code,
            'code',
            IdentityErrorCode.tokenStalePermissions.code,
          ),
        ),
      );
      expect(refreshes, 1);
      expect(transport.requests, hasLength(2));
    });

    test(
      'an error the policy does not accept is thrown without refresh',
      () async {
        var refreshes = 0;
        client = ApiClient(
          transport: transport,
          baseUri: Uri.parse('https://api.example.com/'),
          accessToken: () async => 'token-1',
          sessionRefresh: _staleRefresh(() async => refreshes++),
        );
        transport.next = _json(403, {
          'type': 'about:blank',
          'title': 'Forbidden',
          'status': 403,
          'code': PlatformErrorCode.authForbidden.code,
        });

        await expectLater(
          client.send(IdentityRoutes.revokeOtherSessions, const Empty()),
          throwsA(isA<ApiErrorException>()),
        );
        expect(refreshes, 0);
        expect(transport.requests, hasLength(1));
      },
    );

    test('without a refresh policy the error is thrown as is', () async {
      transport.next = _stale();
      await expectLater(
        client.send(IdentityRoutes.revokeOtherSessions, const Empty()),
        throwsA(isA<ApiErrorException>()),
      );
      expect(transport.requests, hasLength(1));
    });
  });
}

SessionRefreshPolicy _staleRefresh(Future<void> Function() refresh) =>
    SessionRefreshPolicy(
      appliesTo: (problem) =>
          problem.code == IdentityErrorCode.tokenStalePermissions.code,
      refresh: refresh,
    );

TransportResponse _stale() => _json(401, {
  'type': 'about:blank',
  'title': 'Stale permissions',
  'status': 401,
  'code': IdentityErrorCode.tokenStalePermissions.code,
});
