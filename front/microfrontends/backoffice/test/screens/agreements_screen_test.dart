import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_backoffice/src/data/fake_agreements_repository.dart';
import 'package:mf_backoffice/src/l10n/generated/backoffice_localizations.dart';
import 'package:mf_backoffice/src/screens/agreements_screen.dart';
import 'package:shell_core/shell_core.dart';

import '../utils/backoffice_harness.dart';

final _es = lookupBackofficeLocalizations(const Locale('es'));

const _location = '/backoffice/agreements';

Finder _field(String name) => find.byKey(Key('agreement-field-$name'));

Future<void> _fill(WidgetTester tester, String field, String text) async {
  await tester.enterText(_field(field), text);
  await tester.pumpAndSettle();
}

Finder get _publish => find.byKey(const Key('agreement-publish'));

void main() {
  late BackofficeHarness harness;
  late FakeAgreementsRepository repo;

  setUp(() {
    harness = BackofficeHarness();
    repo = FakeAgreementsRepository(
      behavior: DemoBehavior(clock: harness.clock.now),
    );
  });

  group(AgreementsScreen, () {
    testWidgets('lists each agreement with its versions', (tester) async {
      await harness.pump(
        tester,
        location: _location,
        agreementsRepository: repo,
      );

      expect(find.byKey(const ValueKey('agreements-terms')), findsOneWidget);
      expect(find.byKey(const ValueKey('agreements-terms-v1')), findsOneWidget);
      expect(find.textContaining(_es.agreementsBlocking), findsOneWidget);
    });

    testWidgets('a super admin publishes a new version of an agreement', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: _location,
        agreementsRepository: repo,
      );

      await tester.tap(find.byKey(const ValueKey('agreements-publish-terms')));
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(_field('key')).enabled, isFalse);
      await _fill(tester, 'file', 'f-terms-2');
      await _fill(tester, 'sha256', 'sha');
      await _fill(tester, 'effective', '2026-03-01');
      await tester.tap(_publish);
      await tester.pumpAndSettle();

      expect(find.text(_es.agreementsPublished(2)), findsOneWidget);
      expect(find.byKey(const ValueKey('agreements-terms-v2')), findsOneWidget);
    });

    testWidgets('a new agreement needs a valid date and grace period', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: _location,
        agreementsRepository: repo,
      );

      await tester.tap(find.byKey(const Key('agreements-new')));
      await tester.pumpAndSettle();
      await _fill(tester, 'key', 'privacy');
      await _fill(tester, 'title', 'Privacy');
      await _fill(tester, 'file', 'f-privacy-1');
      await _fill(tester, 'sha256', 'sha');
      await _fill(tester, 'language', 'es');
      await _fill(tester, 'effective', '1 March');
      await _fill(tester, 'grace', '400');

      expect(find.text(_es.agreementsFieldEffectiveError), findsOneWidget);
      expect(find.text(_es.agreementsFieldGraceError(365)), findsOneWidget);
      expect(tester.widget<FilledButton>(_publish).onPressed, isNull);

      await _fill(tester, 'effective', '2026-03-01');
      await _fill(tester, 'grace', '30');
      await tester.tap(_publish);
      await tester.pumpAndSettle();

      expect(find.byKey(const ValueKey('agreements-privacy')), findsOneWidget);
    });

    testWidgets('a support session reads but cannot publish', (tester) async {
      await harness.pump(
        tester,
        location: _location,
        agreementsRepository: repo,
        session: harness.platformUser({PlatformRole.support}),
      );

      expect(find.byKey(const ValueKey('agreements-terms')), findsOneWidget);
      expect(find.byKey(const Key('agreements-new')), findsNothing);
      expect(
        find.byKey(const ValueKey('agreements-publish-terms')),
        findsNothing,
      );
    });
  });
}
