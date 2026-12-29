import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:shell_host/src/pages/login_page.dart';
import 'package:shell_host/src/pages/password_reset_page.dart';
import 'package:shell_host/src/pages/sign_up_page.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/flow_harness.dart';

void main() {
  final l10n = lookupAppLocalizations(const Locale('es'));
  const paths = ShellPaths(stepUp: '/step-up');

  Future<void> pump(
    WidgetTester tester,
    FlowHarness harness, {
    String initial = '/login',
  }) async {
    final router = GoRouter(
      initialLocation: initial,
      routes: [
        GoRoute(
          path: paths.login,
          builder: (context, state) => LoginPage(
            session: ValueNotifier(UserSession.anonymous()),
            demoProfiles: const [],
            paths: paths,
            connection: harness.connection,
          ),
        ),
        GoRoute(
          path: paths.signUp,
          builder: (context, state) => SignUpPage(
            connection: harness.connection,
            loginPath: paths.login,
          ),
        ),
        GoRoute(
          path: paths.passwordReset,
          builder: (context, state) => PasswordResetPage(
            connection: harness.connection,
            loginPath: paths.login,
          ),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(TestApp().wrapRouter(router));
    await tester.pumpAndSettle();
  }

  testWidgets('the login links to sign-up, which ends with a verified email', (
    tester,
  ) async {
    final transport = ScriptedTransport()
      ..empty(202)
      ..empty(204);
    final harness = FlowHarness(transport: transport);
    addTearDown(harness.dispose);
    await pump(tester, harness);

    await tester.tap(find.byKey(const ValueKey('sign-in-sign-up')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const ValueKey('sign-up-name')), 'Ana');
    await tester.enterText(
      find.byKey(const ValueKey('sign-up-email')),
      'ana@example.com',
    );
    await tester.enterText(
      find.byKey(const ValueKey('sign-up-password')),
      'a long enough password',
    );
    await tester.tap(find.byKey(const ValueKey('sign-up-submit')));
    await tester.pumpAndSettle();
    expect(
      find.text(l10n.signUpCodeMessage('ana@example.com')),
      findsOneWidget,
    );
    await tester.enterText(
      find.byKey(const ValueKey('sign-up-code')),
      '123456',
    );
    await tester.tap(find.byKey(const ValueKey('sign-up-confirm')));
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('sign-up-done')), findsOneWidget);
    expect(transport.requests.first.uri.path, '/v1/auth/sign-up');
    await expectAccessible(tester);
  });

  testWidgets('a refused reset code shows its message and keeps the form', (
    tester,
  ) async {
    final transport = ScriptedTransport()
      ..empty(202)
      ..problem(
        ProblemFixtures.withCode(
          'IDENTITY.PASSWORD.RESET_INVALID',
          status: 400,
        ),
      );
    final harness = FlowHarness(transport: transport);
    addTearDown(harness.dispose);
    await pump(tester, harness, initial: paths.passwordReset);

    await tester.enterText(
      find.byKey(const ValueKey('password-reset-email')),
      'ana@example.com',
    );
    await tester.tap(find.byKey(const ValueKey('password-reset-request')));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const ValueKey('password-reset-code')),
      'abc123',
    );
    await tester.enterText(
      find.byKey(const ValueKey('password-reset-password')),
      'another long password',
    );
    await tester.tap(find.byKey(const ValueKey('password-reset-confirm')));
    await tester.pumpAndSettle();

    expect(
      find.text(l10n.error_identity_password_reset_invalid),
      findsOneWidget,
    );
    expect(find.byKey(const ValueKey('password-reset-code')), findsOneWidget);
  });
}
