import 'package:flutter/widgets.dart' show Key;
import 'package:contracts/contracts.dart' show MfaFactor;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_account/src/data/fake_account_repository.dart';
import 'package:mf_account/src/screens/screens.dart';
import 'package:mf_account/src/shared/types/account_types.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/test_app.dart';

void main() {
  testWidgets('shows loading and then MFA and passkeys', (tester) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(
        SecurityScreen(
          requestStepUp: approveStepUp,
          repository: FakeAccountRepository(),
        ),
      ),
    );
    expect(find.byType(LoadingView), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.textContaining('App de autenticación'), findsOneWidget);
    expect(find.text('Passkey de MacBook'), findsOneWidget);
    expect(find.text(es.passkeyAdd), findsOneWidget);
  });

  testWidgets('shows empty state for passkeys', (tester) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(
        SecurityScreen(
          requestStepUp: approveStepUp,
          repository: FakeAccountRepository(passkeys: []),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(es.passkeysEmpty), findsOneWidget);
  });

  testWidgets('adding a passkey asks its name, requests MFA and lists it', (
    tester,
  ) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(
        SecurityScreen(
          requestStepUp: approveStepUp,
          repository: FakeAccountRepository(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.passkeyAdd));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('passkey-name')), 'Portátil');
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(AppButton, es.passkeyAdd).last);
    await tester.pumpAndSettle();
    expect(find.text('Portátil'), findsOneWidget);
  });

  testWidgets('changing the password asks for both passwords', (tester) async {
    final es = await loadEs();
    var stepUps = 0;
    await tester.pumpWidget(
      testApp(
        SecurityScreen(
          requestStepUp: () async {
            stepUps++;
            return true;
          },
          repository: FakeAccountRepository(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.passwordChange));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('password-current')), 'old');
    await tester.enterText(find.byKey(const Key('password-new')), 'new-pass');
    await tester.pumpAndSettle();
    await tester.tap(find.text((await loadSharedEs()).actionSave));
    await tester.pumpAndSettle();
    expect(stepUps, 1);
    expect(find.text(es.passwordChanged), findsOneWidget);
  });

  testWidgets('sets up the authenticator app and shows the codes once', (
    tester,
  ) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(
        SecurityScreen(
          requestStepUp: approveStepUp,
          repository: FakeAccountRepository(
            mfa: const MfaStatus([MfaFactor.emailOtp]),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.totpEnroll));
    await tester.pumpAndSettle();
    expect(
      find.text(es.totpSetupMessage(FakeAccountRepository.sampleTotpSecret)),
      findsOneWidget,
    );
    await tester.enterText(
      find.byKey(const Key('totp-code')),
      FakeAccountRepository.sampleCode,
    );
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(AppButton, es.totpEnroll).last);
    await tester.pumpAndSettle();
    expect(find.text(es.recoveryCodesTitle), findsOneWidget);
    await tester.tap(find.text((await loadSharedEs()).close));
    await tester.pumpAndSettle();
    expect(find.text(es.totpRemove), findsOneWidget);
  });

  testWidgets('removes the authenticator app after a confirmation', (
    tester,
  ) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(
        SecurityScreen(
          requestStepUp: approveStepUp,
          repository: FakeAccountRepository(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.totpRemove));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(AppButton, es.totpRemove).last);
    await tester.pumpAndSettle();
    expect(find.text(es.totpRemoved), findsOneWidget);
    expect(find.text(es.totpEnroll), findsOneWidget);
  });

  testWidgets('regenerating codes requests MFA and shows the new ones', (
    tester,
  ) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(
        SecurityScreen(
          requestStepUp: approveStepUp,
          repository: FakeAccountRepository(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text(es.recoveryRegenerate), 100);
    await tester.ensureVisible(find.text(es.recoveryRegenerate));
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.recoveryRegenerate));
    await tester.pumpAndSettle();
    expect(find.text(es.recoveryCodesTitle), findsOneWidget);
    expect(find.text('AB100-CD200'), findsOneWidget);
  });

  group(SecurityScreen, () {
    testWidgets('meets the accessibility guidelines', (tester) async {
      await tester.pumpWidget(
        testApp(
          SecurityScreen(
            requestStepUp: approveStepUp,
            repository: FakeAccountRepository(),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await expectAccessible(tester);
    });

    testWidgets('keeps the content centered and narrow on wide windows', (
      tester,
    ) async {
      await pumpAtWidths(
        tester,
        testApp(
          SecurityScreen(
            requestStepUp: approveStepUp,
            repository: FakeAccountRepository(),
          ),
        ),
        widths: const [320, 800, 1280],
        check: (width) async {
          await tester.pumpAndSettle();
          final card = find.byType(AppCard).first;
          expect(
            tester.getSize(card).width,
            lessThanOrEqualTo(AppLayout.readingWidth),
          );
          if (width == 1280) {
            expect(tester.getCenter(card).dx, closeTo(640, 1));
          }
        },
      );
    });

    testWidgets('shows the new codes in a dialog with the account texts', (
      tester,
    ) async {
      final es = await loadEs();
      final clock = FakeClock();
      await tester.pumpWidget(
        testApp(
          SecurityScreen(
            requestStepUp: approveStepUp,
            repository: FakeAccountRepository(),
          ),
          session: testSession(mfaFresh: true, clock: clock),
          clock: clock,
        ),
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.text(es.recoveryRegenerate), 100);
      await tester.ensureVisible(find.text(es.recoveryRegenerate));
      await tester.pumpAndSettle();
      await tester.tap(find.text(es.recoveryRegenerate));
      await tester.pumpAndSettle();
      expect(find.text(es.recoveryCodesTitle), findsOneWidget);
      expect(find.text('AB100-CD200'), findsOneWidget);
      await tester.tap(find.text((await loadSharedEs()).close));
      await tester.pumpAndSettle();
      expect(find.text(es.recoveryCodesTitle), findsNothing);
    });
  });
}
