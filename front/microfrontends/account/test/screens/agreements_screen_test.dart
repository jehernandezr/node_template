import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/widgets.dart' show Key;
import 'package:mf_account/src/data/fake_account_repository.dart';
import 'package:mf_account/src/screens/screens.dart';
import 'package:mf_account/src/screens/widgets/account_widgets.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/test_app.dart';

void main() {
  testWidgets('shows loading and then pending and accepted', (tester) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(AgreementsScreen(repository: FakeAccountRepository())),
    );
    expect(find.byType(LoadingView), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.text('Política de privacidad'), findsOneWidget);
    expect(find.text('Consentimiento de marketing'), findsOneWidget);
    expect(find.text('Términos de servicio'), findsOneWidget);
    expect(find.text(es.reviewAndAccept), findsNWidgets(2));
  });

  testWidgets('shows empty state with no pending items', (tester) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(
        AgreementsScreen(
          repository: FakeAccountRepository(pendingAgreements: []),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(es.pendingEmptyTitle), findsOneWidget);
    expect(find.text(es.reviewAndAccept), findsNothing);
  });

  testWidgets('a code agreement asks for the emailed code', (tester) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(AgreementsScreen(repository: FakeAccountRepository())),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.reviewAndAccept).last);
    await tester.pumpAndSettle();
    expect(find.text(es.codeDialogMessage('1')), findsOneWidget);
    await tester.enterText(
      find.byKey(const Key('agreement-code')),
      FakeAccountRepository.sampleCode,
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.accept));
    await tester.pumpAndSettle();
    expect(find.text(es.agreementAccepted), findsOneWidget);
    expect(find.text(es.reviewAndAccept), findsOneWidget);
  });

  testWidgets('a document link goes to the saver', (tester) async {
    final es = await loadEs();
    final saver = RecordingFileSaver(outcome: SaveOutcome.copied);
    await tester.pumpWidget(
      testApp(
        AgreementsScreen(repository: FakeAccountRepository(), saver: saver),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.readDocument).first);
    await tester.pumpAndSettle();
    expect(saver.openedLinks, hasLength(1));
    expect(find.text(es.linkCopied), findsOneWidget);
  });

  testWidgets('a consent in force can be withdrawn', (tester) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(AgreementsScreen(repository: FakeAccountRepository())),
    );
    await tester.pumpAndSettle();
    expect(find.text(es.downloadEvidence), findsWidgets);
    await tester.ensureVisible(find.text(es.withdraw));
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.withdraw));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(AppButton, es.withdraw).last);
    await tester.pumpAndSettle();
    expect(find.text(es.agreementWithdrawn), findsOneWidget);
    expect(find.text(es.withdraw), findsNothing);
  });

  testWidgets('accepting an agreement moves it to the history', (tester) async {
    final es = await loadEs();
    await tester.pumpWidget(
      testApp(AgreementsScreen(repository: FakeAccountRepository())),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.reviewAndAccept).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text(es.accept));
    await tester.pumpAndSettle();
    expect(find.text(es.reviewAndAccept), findsOneWidget);
    expect(find.text('Política de privacidad'), findsOneWidget);
    expect(find.textContaining(es.versionLabel('')), findsWidgets);
  });

  group(AgreementsScreen, () {
    testWidgets('meets the accessibility guidelines', (tester) async {
      await tester.pumpWidget(
        testApp(AgreementsScreen(repository: FakeAccountRepository())),
      );
      await tester.pumpAndSettle();
      await expectAccessible(tester);
    });

    testWidgets('keeps the content centered and narrow on wide windows', (
      tester,
    ) async {
      await pumpAtWidths(
        tester,
        testApp(AgreementsScreen(repository: FakeAccountRepository())),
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

    testWidgets('the review dialog explains the version', (tester) async {
      final es = await loadEs();
      await tester.pumpWidget(
        testApp(AgreementsScreen(repository: FakeAccountRepository())),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(es.reviewAndAccept).first);
      await tester.pumpAndSettle();
      expect(find.text(es.reviewDialogMessage('2')), findsOneWidget);
      await tester.tap(find.text((await loadSharedEs()).actionCancel));
      await tester.pumpAndSettle();
      expect(find.text(es.reviewAndAccept), findsNWidgets(2));
    });
  });
}
