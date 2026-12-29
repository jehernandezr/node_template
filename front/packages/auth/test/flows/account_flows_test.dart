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
}
