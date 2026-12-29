import 'dart:convert';

import 'package:api/api.dart';
import 'package:auth/auth.dart';
import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  late ScriptedTransport transport;
  late ApiClient client;

  setUp(() {
    transport = ScriptedTransport();
    client = ApiClient(
      transport: transport,
      baseUri: Uri.parse('https://api.example.com'),
      accessToken: () async => null,
    );
  });

  Map<String, Object?> body(int index) =>
      jsonDecode(transport.requests[index].body ?? '{}')
          as Map<String, Object?>;

  group(SignUpFlow, () {
    test('registers, verifies the emailed code and resends one', () async {
      transport
        ..empty(202)
        ..empty(202)
        ..empty(204);
      final flow = SignUpFlow(client);
      addTearDown(flow.dispose);

      await flow.signUp(
        email: 'ana@example.com',
        password: 'a long enough password',
        displayName: 'Ana',
        locale: 'es',
      );
      final codeStep = flow.step;
      await flow.resend();
      await flow.confirm('123456');

      expect(codeStep, AccountStep.code);
      expect(flow.step, AccountStep.done);
      expect(flow.email, 'ana@example.com');
      expect(transport.requests.map((request) => request.uri.path), [
        '/v1/auth/sign-up',
        '/v1/auth/email-verifications',
        '/v1/auth/email-verifications/confirm',
      ]);
      expect(body(1), {'email': 'ana@example.com'});
      expect(body(2), {'token': '123456'});
    });

    test('a refused code keeps the step and records its code', () async {
      transport
        ..empty(202)
        ..problem(
          ProblemFixtures.withCode(
            IdentityErrorCode.userEmailVerificationInvalid.code,
            status: 400,
          ),
        );
      final flow = SignUpFlow(client);
      addTearDown(flow.dispose);
      await flow.signUp(
        email: 'ana@example.com',
        password: 'a long enough password',
        displayName: 'Ana',
        locale: 'es',
      );

      final done = await flow.confirm('000000');

      expect(done, isFalse);
      expect(flow.step, AccountStep.code);
      expect(
        flow.errorCode,
        IdentityErrorCode.userEmailVerificationInvalid.code,
      );
      expect(flow.busy, isFalse);
    });

    test('a request that breaks the contract never reaches the API', () async {
      final flow = SignUpFlow(client);
      addTearDown(flow.dispose);

      await flow.signUp(
        email: 'not an email',
        password: 'x',
        displayName: '',
        locale: 'es',
      );

      expect(flow.step, AccountStep.form);
      expect(flow.errorCode, PlatformErrorCode.validationInvalidInput.code);
      expect(transport.requests, isEmpty);
    });
  });

  group(PasswordResetFlow, () {
    test('asks for a code and sets the new password with it', () async {
      transport
        ..empty(202)
        ..empty(204);
      final flow = PasswordResetFlow(client);
      addTearDown(flow.dispose);

      await flow.request('ana@example.com');
      await flow.confirm(code: 'abc123', newPassword: 'another long password');

      expect(flow.step, AccountStep.done);
      expect(body(1), {
        'token': 'abc123',
        'newPassword': 'another long password',
      });
      expect(transport.requests.first.uri.path, '/v1/auth/password-resets');
    });
  });

  group(TenantsFlow, () {
    const home = '0193f1c2-0000-7000-8000-0000000000b1';
    const invited = '0193f1c2-0000-7000-8000-0000000000b2';
    final now = DateTime.utc(2026, 12, 29, 12);
    late FakeAuthRepository repo;
    late IdentityConnection connection;
    late String accessTenant;

    Map<String, Object?> tenant(String id, String name) => {
      'id': id,
      'slug': name.toLowerCase(),
      'name': name,
      'kind': TenantKind.organization.wireCode,
      'status': TenantLifecycle.active.wireCode,
      'joinedAt': '2026-12-01T00:00:00.000Z',
    };

    SessionTokens tokens(String access) => SessionTokens(
      accessToken: access,
      accessExpiresAt: now.add(const Duration(minutes: 15)),
      sessionToken: 'session-$access',
    );

    setUp(() async {
      repo = FakeAuthRepository()
        ..signInResult = SignInResponse(
          status: SignInStatus.authenticated,
          tokens: tokens('a1'),
        );
      accessTenant = home;
      final manager = SessionManager(
        repository: repo,
        tokenStore: FakeTokenStore(),
        clock: () => now,
      );
      connection = IdentityConnection.withParts(
        sessionManager: manager,
        apiClient: ApiClient(
          transport: transport,
          baseUri: Uri.parse('https://api.example.com'),
          accessToken: manager.accessToken,
        ),
        loadAccess: () async => SessionAccess(
          userId: '0193f1c2-0000-7000-8000-0000000000a1',
          tenantId: accessTenant,
          sessionId: '0193f1c2-0000-7000-8000-0000000000c1',
          permissions: const [],
          roles: const [],
          platformRoles: const [],
          permissionVersion: '1.1',
          features: const [],
          flags: const [],
          mfaVerifiedAt: null,
        ),
      );
      await connection.sessionManager.signIn(
        const SignInRequest(email: 'ana@example.com', password: 'x'),
      );
      await connection.reloadAccess();
    });

    test(
      'accepts an invitation, lists its company and switches to it',
      () async {
        transport
          ..json(200, {
            'items': [tenant(home, 'Acme')],
            'nextCursor': null,
          })
          ..empty(204)
          ..json(200, {
            'items': [tenant(home, 'Acme'), tenant(invited, 'Globex')],
            'nextCursor': null,
          });
        repo.switchTenantResult = tokens('a2');
        final flow = TenantsFlow(connection);
        addTearDown(flow.dispose);

        await flow.load();
        final before = flow.tenants.map((t) => t.name).toList();
        await flow.accept('INVITE-CODE');
        accessTenant = invited;
        await flow.switchTo(invited);

        expect(before, ['Acme']);
        expect(flow.tenants.map((t) => t.name), ['Acme', 'Globex']);
        expect(body(1), {'token': 'INVITE-CODE'});
        expect(repo.lastSwitchTenant?.tenantId, invited);
        expect(flow.step, AccountStep.done);
        expect(flow.currentTenantId, invited);
        expect(await connection.sessionManager.accessToken(), 'a2');
      },
    );

    test('a refused switch keeps the company and records its code', () async {
      final flow = TenantsFlow(connection);
      addTearDown(flow.dispose);

      final done = await flow.switchTo(invited);

      expect(done, isFalse);
      expect(flow.errorCode, IdentityErrorCode.tenantNotMember.code);
      expect(flow.currentTenantId, home);
      expect(flow.step, AccountStep.form);
    });
  });
}
