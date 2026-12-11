import 'dart:async';
import 'dart:convert';

import 'package:api/api.dart';
import 'package:auth/auth.dart';
import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';

final t0 = DateTime.utc(2026, 11, 13, 12);

/// Identity: answers each exchange with a new backoffice token that expires
/// in ten minutes, and records the session token each one carried.
class _Identity implements HttpTransport {
  final List<String?> exchangedWith = [];
  Completer<void>? gate;
  int status = 201;

  @override
  Future<TransportResponse> send(TransportRequest request) async {
    exchangedWith.add(request.headers['authorization']);
    await gate?.future;
    if (status != 201) {
      return TransportResponse(
        statusCode: status,
        headers: const {'content-type': 'application/problem+json'},
        body: jsonEncode({
          'type': 'about:blank',
          'title': 'Step-up required',
          'status': status,
          'code': 'IDENTITY.MFA.STEP_UP_REQUIRED',
        }),
      );
    }
    return TransportResponse(
      statusCode: 201,
      headers: const {'content-type': 'application/json'},
      body: jsonEncode({
        'accessToken': 'backoffice-${exchangedWith.length}',
        'accessExpiresAt': t0
            .add(const Duration(minutes: 10))
            .toIso8601String(),
      }),
    );
  }

  @override
  void close() {}
}

void main() {
  late _Identity identity;
  late String? session;
  late DateTime now;
  late BackofficeTokens tokens;

  setUp(() {
    identity = _Identity();
    session = 'session-a';
    now = t0;
    tokens = BackofficeTokens(
      sessionClient: ApiClient(
        transport: identity,
        baseUri: Uri.parse('https://api.example.com'),
        accessToken: () async => session,
      ),
      sessionToken: () async => session,
      clock: () => now,
    );
  });

  test('exchanges the session token once and reuses the result', () async {
    expect(await tokens.accessToken(), 'backoffice-1');
    expect(await tokens.accessToken(), 'backoffice-1');
    expect(identity.exchangedWith, ['Bearer session-a']);
  });

  test('exchanges again when the session token changes', () async {
    await tokens.accessToken();
    session = 'session-b';

    expect(await tokens.accessToken(), 'backoffice-2');
    expect(identity.exchangedWith.last, 'Bearer session-b');
  });

  test('exchanges again shortly before the token expires', () async {
    await tokens.accessToken();
    now = t0.add(const Duration(minutes: 9, seconds: 45));

    expect(await tokens.accessToken(), 'backoffice-2');
  });

  test('exchanges again after an invalidation', () async {
    await tokens.accessToken();
    tokens.invalidate();

    expect(await tokens.accessToken(), 'backoffice-2');
  });

  test('shares one exchange between concurrent calls', () async {
    identity.gate = Completer<void>();
    final first = tokens.accessToken();
    final second = tokens.accessToken();
    identity.gate!.complete();

    expect(await Future.wait([first, second]), [
      'backoffice-1',
      'backoffice-1',
    ]);
    expect(identity.exchangedWith, hasLength(1));
  });

  test('answers null without a session and calls nothing', () async {
    session = null;

    expect(await tokens.accessToken(), isNull);
    expect(identity.exchangedWith, isEmpty);
  });

  test('passes on the refusal of identity and caches nothing', () async {
    identity.status = 403;

    await expectLater(tokens.accessToken(), throwsA(isA<ApiErrorException>()));
    identity.status = 201;
    expect(await tokens.accessToken(), 'backoffice-2');
  });
}
