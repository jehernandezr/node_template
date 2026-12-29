import 'package:api/api.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_account/src/data/account_data.dart';
import 'package:mf_account/src/data/fake_account_repository.dart';
import 'package:mf_account/src/screens/account_screens.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/recording_step_up.dart';
import '../utils/test_app.dart';

void main() {
  testWidgets('revoking a session in one scope does not affect a new scope', (
    tester,
  ) async {
    final es = await loadEs();
    final scopeA = testScope();
    await tester.pumpWidget(testApp(AccountScreens.sessions(scopeA)));
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.sessionClose).first);
    await tester.pumpAndSettle();
    expect(find.text('Safari en iPhone'), findsNothing);

    await tester.pumpWidget(const SizedBox());
    final scopeB = testScope();
    await tester.pumpWidget(testApp(AccountScreens.sessions(scopeB)));
    await tester.pumpAndSettle();
    expect(find.text('Safari en iPhone'), findsOneWidget);
  });

  testWidgets('the screen reuses the repository of the same scope', (
    tester,
  ) async {
    final es = await loadEs();
    final scope = testScope();
    await tester.pumpWidget(testApp(AccountScreens.sessions(scope)));
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.sessionClose).first);
    await tester.pumpAndSettle();

    await tester.pumpWidget(const SizedBox());
    await tester.pumpWidget(testApp(AccountScreens.sessions(scope)));
    await tester.pumpAndSettle();
    expect(find.text('Safari en iPhone'), findsNothing);
  });

  testWidgets('signing out of the account calls services.signOut', (
    tester,
  ) async {
    final shared = await loadSharedEs();
    var signOuts = 0;
    final scope = testScope(onSignOut: () async => signOuts++);
    await tester.pumpWidget(testApp(AccountScreens.overview(scope)));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text(shared.actionSignOut), 100);
    await tester.ensureVisible(find.text(shared.actionSignOut));
    await tester.pumpAndSettle();
    await tester.tap(find.text(shared.actionSignOut));
    await tester.pumpAndSettle();
    expect(signOuts, 1);
  });

  testWidgets('closing the scope releases the repository', (tester) async {
    final scope = testScope();
    await tester.pumpWidget(testApp(AccountScreens.sessions(scope)));
    await tester.pumpAndSettle();
    final repository = scope.repository(AccountData.repository);
    expect((repository as FakeAccountRepository).isDisposed, isFalse);
    await scope.dispose();
    expect(repository.isDisposed, isTrue);
  });

  testWidgets('sensitive actions request the step-up from the services', (
    tester,
  ) async {
    final es = await loadEs();
    final stepUp = RecordingStepUp(answer: false);
    final scope = testScope(onStepUp: stepUp.call);
    addTearDown(scope.dispose);
    await tester.pumpWidget(testApp(AccountScreens.sessions(scope)));
    await tester.pumpAndSettle();

    await tester.tap(find.text(es.sessionsCloseOthers));
    await tester.pumpAndSettle();

    expect(stepUp.calls, 1);
    expect(find.text('Safari en iPhone'), findsOneWidget);
  });

  testWidgets(
    'in live mode security shows the factor and passkeys without registering one',
    (tester) async {
      final es = await loadEs();
      final transport = ScriptedTransport()
        ..json(200, {
          'factors': ['email_otp', 'recovery_code', 'passkey'],
        })
        ..json(200, {
          'items': [
            {
              'id': '0193f1c2-0000-7000-8000-000000000001',
              'name': 'MacBook',
              'createdAt': '2026-11-12T10:00:00.000Z',
              'lastUsedAt': null,
              'backedUp': true,
            },
          ],
          'nextCursor': null,
        });
      final scope = liveScope(
        ApiClient(
          transport: transport,
          baseUri: Uri.parse('https://api.example.com'),
          accessToken: () async => 'token',
        ),
      );
      addTearDown(scope.dispose);
      await tester.pumpWidget(
        testApp(AccountScreens.security(scope), session: testSession()),
      );
      await tester.pumpAndSettle();

      expect(find.text('MacBook'), findsOneWidget);
      expect(find.text(es.passkeyAdd), findsNothing);
      expect(find.text(es.recoveryRegenerate), findsOneWidget);
    },
  );
}
