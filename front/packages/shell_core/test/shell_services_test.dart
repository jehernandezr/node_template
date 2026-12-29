import 'package:api/api.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shell_core/shell_core.dart';

import 'utils/idle_transport.dart';

ApiClient _client() => ApiClient(
  transport: IdleTransport(),
  baseUri: Uri.parse('https://api.example.com'),
);

void main() {
  group('ShellServices', () {
    test('gives the backoffice client of a live shell', () {
      final backoffice = _client();
      final services = ShellServices(
        session: UserSession.anonymous(),
        mode: ShellMode.live,
        api: _client(),
        backofficeApi: backoffice,
      );

      expect(services.backofficeApi, same(backoffice));
    });

    test('has no backoffice client in demo mode', () {
      final services = ShellServices(
        session: UserSession.anonymous(),
        mode: ShellMode.demo,
      );

      expect(() => services.backofficeApi, throwsStateError);
    });

    test('has no backoffice client in a live shell built without one', () {
      final services = ShellServices(
        session: UserSession.anonymous(),
        mode: ShellMode.live,
        api: _client(),
      );

      expect(() => services.backofficeApi, throwsStateError);
    });

    test('makes passkeys only when the platform has them', () async {
      final without = ShellServices(
        session: UserSession.anonymous(),
        mode: ShellMode.demo,
      );
      final with_ = ShellServices(
        session: UserSession.anonymous(),
        mode: ShellMode.demo,
        onCreatePasskey: (options) async => 'credential-of-$options',
      );

      expect(without.canCreatePasskey, isFalse);
      await expectLater(without.createPasskey('o'), throwsUnsupportedError);
      expect(with_.canCreatePasskey, isTrue);
      expect(await with_.createPasskey('o'), 'credential-of-o');
    });
  });
}
