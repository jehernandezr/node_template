import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_backoffice/mf_backoffice.dart';
import 'package:mf_backoffice/src/data/fake_reconciliation_repository.dart';
import 'package:mf_backoffice/src/l10n/generated/backoffice_localizations.dart';
import 'package:mf_backoffice/src/screens/reconciliation_screen.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/backoffice_harness.dart';

final _es = lookupBackofficeLocalizations(const Locale('es'));

const _path = '/backoffice/reconciliation';

Finder get _assignFirst =>
    find.byKey(const ValueKey('reconciliation-assign-exc-1'));

Finder get _resolveSecond =>
    find.byKey(const ValueKey('reconciliation-resolve-exc-2'));

void main() {
  late BackofficeHarness harness;
  late FakeReconciliationRepository repo;

  setUp(() {
    harness = BackofficeHarness();
    repo = FakeReconciliationRepository(
      behavior: DemoBehavior(clock: harness.clock.now),
    );
  });

  Future<void> answer(WidgetTester tester, String text) async {
    await tester.enterText(find.byKey(const Key('reason-field')), text);
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('reason-confirm')));
    await tester.pumpAndSettle();
  }

  group(ReconciliationScreen, () {
    testWidgets('lists the open exceptions of each service', (tester) async {
      await harness.pump(
        tester,
        location: _path,
        reconciliationRepository: repo,
      );

      expect(
        find.text(_es.reconciliationService('billing', 2)),
        findsOneWidget,
      );
      expect(
        find.text(
          _es.reconciliationHeading(
            _es.reconciliationInternal,
            '189000',
            'COP',
          ),
        ),
        findsOneWidget,
      );
      expect(
        find.text(_es.reconciliationReference('FAC-000042')),
        findsOneWidget,
      );
      expect(find.text(_es.reconciliationUnassigned), findsOneWidget);
      expect(find.text(_es.reconciliationOwner('finance-ana')), findsOneWidget);
    });

    testWidgets('finance assigns an exception and resolves another', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: _path,
        reconciliationRepository: repo,
        session: harness.platformUser({PlatformRole.finance}),
      );

      await tester.tap(_assignFirst);
      await tester.pumpAndSettle();
      await answer(tester, 'luis');

      expect(find.text(_es.reconciliationAssigned), findsOneWidget);
      expect(find.text(_es.reconciliationOwner('luis')), findsOneWidget);

      await tester.tap(_resolveSecond);
      await tester.pumpAndSettle();
      await answer(tester, 'Bank fee booked by hand.');

      expect(find.text(_es.reconciliationResolved), findsOneWidget);
      expect(
        find.text(_es.reconciliationService('billing', 1)),
        findsOneWidget,
      );
    });

    testWidgets('support reads the exceptions but cannot work them', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: _path,
        reconciliationRepository: repo,
        session: harness.platformUser({PlatformRole.support}),
      );

      expect(
        find.text(_es.reconciliationService('billing', 2)),
        findsOneWidget,
      );
      expect(_assignFirst, findsNothing);
    });

    testWidgets('a service without open exceptions says so', (tester) async {
      await repo.resolve('billing', 'exc-1', 'Matched by hand.');
      await repo.resolve('billing', 'exc-2', 'Bank fee.');

      await harness.pump(
        tester,
        location: _path,
        reconciliationRepository: repo,
      );

      expect(find.text(_es.reconciliationEmpty), findsOneWidget);
    });

    testWidgets('the live manifest serves the reconciliation', (tester) async {
      await harness.pump(
        tester,
        location: _path,
        manifest: backofficeLiveManifest,
        reconciliationRepository: repo,
      );

      expect(
        find.text(_es.reconciliationService('billing', 2)),
        findsOneWidget,
      );
    });

    for (final (size, textScale) in [
      (const Size(320, 800), null),
      (const Size(1280, 1600), null),
      (const Size(320, 800), 2.0),
    ]) {
      testWidgets(
        'is accessible and fits at $size with text scale $textScale',
        (tester) async {
          await harness.pump(
            tester,
            location: _path,
            reconciliationRepository: repo,
            size: size,
            textScale: textScale,
          );

          expect(tester.takeException(), isNull);
          await expectAccessible(tester);
        },
      );
    }
  });
}
