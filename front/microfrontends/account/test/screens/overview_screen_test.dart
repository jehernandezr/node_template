import 'package:flutter/widgets.dart' show Key;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_account/src/data/fake_account_repository.dart';
import 'package:mf_account/src/screens/screens.dart';
import 'package:mf_account/src/screens/widgets/account_widgets.dart';
import 'package:mf_account/src/shared/types/account_types.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/test_app.dart';

class _FailingRepository extends FakeAccountRepository {
  _FailingRepository(this.error) : super();

  final Object error;

  @override
  Future<AccountProfile> loadProfile() => Future.error(error);
}

void main() {
  testWidgets('shows loading and then the profile with links', (tester) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(
        AccountOverviewScreen(
          repository: FakeAccountRepository(),
          onSignOut: () async {},
          requestStepUp: approveStepUp,
        ),
      ),
    );
    expect(find.byType(LoadingView), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.text(es.overviewTitle), findsOneWidget);
    expect(find.text('Ana Pérez'), findsOneWidget);
    expect(find.text('ana@ejemplo.com'), findsOneWidget);
    expect(find.text(es.organizationLine('Organización demo')), findsOneWidget);
    expect(find.text(es.sessionsTitle), findsOneWidget);
    expect(find.text(es.devicesLinkTitle), findsOneWidget);
    expect(find.text(es.securityLinkTitle), findsOneWidget);
    expect(find.text(es.agreementsLinkTitle), findsOneWidget);
  });

  testWidgets('shows a generic error with retry when loading fails', (
    tester,
  ) async {
    final es = await loadEs();
    final shared = await loadSharedEs();
    await tester.pumpWidget(
      testApp(
        AccountOverviewScreen(
          repository: _FailingRepository(Exception('boom')),
          onSignOut: () async {},
          requestStepUp: approveStepUp,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byType(ErrorView), findsOneWidget);
    expect(find.text(es.loadError), findsOneWidget);
    expect(find.text(shared.actionRetry), findsOneWidget);
  });

  testWidgets('an ApiErrorException shows the code and the trace', (
    tester,
  ) async {
    final es = await loadEs();
    final shared = await loadSharedEs();
    await tester.pumpWidget(
      testApp(
        AccountOverviewScreen(
          repository: _FailingRepository(testApiError()),
          onSignOut: () async {},
          requestStepUp: approveStepUp,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byType(ErrorView), findsOneWidget);
    expect(find.text(es.loadError), findsOneWidget);
    expect(
      find.textContaining('${shared.errorCodeLabel}: PLATFORM.AUTH.FORBIDDEN'),
      findsOneWidget,
    );
    expect(
      find.textContaining('${shared.errorTraceIdLabel}: trace-123'),
      findsOneWidget,
    );
  });

  testWidgets('signing out calls onSignOut', (tester) async {
    final shared = await loadSharedEs();
    var signOuts = 0;
    await tester.pumpWidget(
      testApp(
        AccountOverviewScreen(
          repository: FakeAccountRepository(),
          onSignOut: () async => signOuts++,
          requestStepUp: approveStepUp,
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text(shared.actionSignOut), 100);
    await tester.ensureVisible(find.text(shared.actionSignOut));
    await tester.pumpAndSettle();
    await tester.tap(find.text(shared.actionSignOut));
    await tester.pumpAndSettle();
    expect(signOuts, 1);
  });

  testWidgets('renames the user from the profile card', (tester) async {
    final es = await loadEs();
    final shared = await loadSharedEs();
    await tester.pumpWidget(
      testApp(
        AccountOverviewScreen(
          repository: FakeAccountRepository(),
          onSignOut: () async {},
          requestStepUp: approveStepUp,
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.profileRename));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('profile-name')), 'Ana María');
    await tester.pumpAndSettle();
    await tester.tap(find.text(shared.actionSave));
    await tester.pumpAndSettle();
    expect(find.text('Ana María'), findsOneWidget);
    expect(find.text(es.profileRenamed), findsOneWidget);
  });

  testWidgets('changes the email with the code sent to the new address', (
    tester,
  ) async {
    final es = await loadEs();
    var stepUps = 0;
    await tester.pumpWidget(
      testApp(
        AccountOverviewScreen(
          repository: FakeAccountRepository(),
          onSignOut: () async {},
          requestStepUp: () async {
            stepUps++;
            return true;
          },
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.emailChange));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('email-new')), 'ana@nuevo.com');
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(AppButton, es.emailChange).last);
    await tester.pumpAndSettle();
    expect(find.text(es.emailCodeMessage('ana@nuevo.com')), findsOneWidget);
    await tester.enterText(
      find.byKey(const Key('email-code')),
      FakeAccountRepository.sampleCode,
    );
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(AppButton, es.emailChange).last);
    await tester.pumpAndSettle();
    expect(stepUps, 1);
    expect(find.text('ana@nuevo.com'), findsOneWidget);
    expect(find.text(es.emailChanged), findsOneWidget);
  });

  testWidgets('a confirmed deletion signs out', (tester) async {
    final es = await loadEs();
    var signOuts = 0;
    await tester.pumpWidget(
      testApp(
        AccountOverviewScreen(
          repository: FakeAccountRepository(),
          onSignOut: () async => signOuts++,
          requestStepUp: approveStepUp,
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text(es.accountDelete), 100);
    await tester.ensureVisible(find.text(es.accountDelete));
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.accountDelete));
    await tester.pumpAndSettle();
    expect(find.text(es.accountDeleteMessage), findsOneWidget);
    await tester.tap(find.widgetWithText(AppButton, es.accountDelete).last);
    await tester.pumpAndSettle();
    expect(signOuts, 1);
  });

  testWidgets('meets the accessibility guidelines', (tester) async {
    await tester.pumpWidget(
      testApp(
        AccountOverviewScreen(
          repository: FakeAccountRepository(),
          onSignOut: () async {},
          requestStepUp: approveStepUp,
        ),
      ),
    );
    await tester.pumpAndSettle();
    await expectAccessible(tester);
  });

  testWidgets('keeps the list centered and narrow on wide windows', (
    tester,
  ) async {
    await pumpAtWidths(
      tester,
      testApp(
        AccountOverviewScreen(
          repository: FakeAccountRepository(),
          onSignOut: () async {},
          requestStepUp: approveStepUp,
        ),
      ),
      widths: const [320, 800, 1280],
      check: (width) async {
        await tester.pumpAndSettle();
        final card = find.byType(AccountRowCard).first;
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
}
