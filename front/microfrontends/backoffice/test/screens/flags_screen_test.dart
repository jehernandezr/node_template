import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_backoffice/mf_backoffice.dart';
import 'package:mf_backoffice/src/data/fake_feature_flags_repository.dart';
import 'package:mf_backoffice/src/l10n/generated/backoffice_localizations.dart';
import 'package:mf_backoffice/src/screens/flags_screen.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/backoffice_harness.dart';

final _es = lookupBackofficeLocalizations(const Locale('es'));

const _identity = '/backoffice/flags/identity';

Finder get _newRule => find.byKey(const Key('flags-new'));

Future<void> _fill(WidgetTester tester, String field, String text) async {
  await tester.enterText(find.byKey(Key('flag-field-$field')), text);
  await tester.pumpAndSettle();
}

void main() {
  late BackofficeHarness harness;
  late FakeFeatureFlagsRepository repo;

  setUp(() {
    harness = BackofficeHarness();
    repo = FakeFeatureFlagsRepository(
      behavior: DemoBehavior(clock: harness.clock.now),
    );
  });

  group(FlagsScreen, () {
    testWidgets('asks for a service and opens its rules', (tester) async {
      final mounted = await harness.pump(
        tester,
        location: '/backoffice/flags',
        flagsRepository: repo,
      );

      expect(find.text(_es.flagsSelectService), findsOneWidget);
      await tester.tap(find.byKey(const Key('flags-service-identity')));
      await tester.pumpAndSettle();

      expect(mounted.location.path, _identity);
      expect(
        find.byKey(const ValueKey('flags-rule-log-level')),
        findsOneWidget,
      );
      expect(find.text(_es.flagsVariant('debug')), findsOneWidget);
      expect(find.textContaining(_es.flagsConfigured), findsOneWidget);
    });

    testWidgets('a super admin stores a new rule with a reason', (
      tester,
    ) async {
      await harness.pump(tester, location: _identity, flagsRepository: repo);

      await tester.tap(_newRule);
      await tester.pumpAndSettle();
      await _fill(tester, 'name', 'dark_mode');
      await _fill(tester, 'rollout', '25');
      await _fill(tester, 'groups', 'beta, staff');
      await _fill(tester, 'reason', 'pilot');
      await tester.tap(find.byKey(const Key('flag-save')));
      await tester.pumpAndSettle();

      expect(find.text(_es.flagsSaved), findsOneWidget);
      expect(
        find.byKey(const ValueKey('flags-rule-dark_mode')),
        findsOneWidget,
      );
      expect(find.text(_es.flagsGroups('beta, staff')), findsOneWidget);
    });

    testWidgets('refuses a rollout outside 0 to 100', (tester) async {
      await harness.pump(tester, location: _identity, flagsRepository: repo);

      await tester.tap(_newRule);
      await tester.pumpAndSettle();
      await _fill(tester, 'name', 'dark_mode');
      await _fill(tester, 'rollout', '120');
      await _fill(tester, 'reason', 'pilot');

      expect(find.text(_es.flagsFieldRolloutError), findsOneWidget);
      expect(
        tester
            .widget<FilledButton>(find.byKey(const Key('flag-save')))
            .onPressed,
        isNull,
      );
    });

    testWidgets('removing a stored rule asks for a reason', (tester) async {
      await harness.pump(tester, location: _identity, flagsRepository: repo);

      await tester.tap(find.byKey(const ValueKey('flags-remove-log-level')));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('reason-field')), 'done');
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('reason-confirm')));
      await tester.pumpAndSettle();

      expect(find.text(_es.flagsRemoved), findsOneWidget);
      expect(find.byKey(const ValueKey('flags-rule-log-level')), findsNothing);
    });

    testWidgets('a service that reads its configuration is read-only', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: '/backoffice/flags/reports',
        flagsRepository: repo,
      );

      expect(find.text(_es.flagsReadOnly), findsOneWidget);
      expect(_newRule, findsNothing);
      expect(find.byKey(const ValueKey('flags-edit-pdf_export')), findsNothing);
    });

    testWidgets('support reads the rules but cannot change them', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: _identity,
        flagsRepository: repo,
        session: harness.platformUser({PlatformRole.support}),
      );

      expect(
        find.byKey(const ValueKey('flags-rule-log-level')),
        findsOneWidget,
      );
      expect(_newRule, findsNothing);
      expect(find.byKey(const ValueKey('flags-edit-log-level')), findsNothing);
    });

    testWidgets('the live company list links to the flags', (tester) async {
      final mounted = await harness.pump(
        tester,
        location: '/backoffice',
        manifest: backofficeLiveManifest,
        flagsRepository: repo,
      );

      await tester.tap(find.byKey(const Key('tenants-open-flags')));
      await tester.pumpAndSettle();

      expect(mounted.location.path, '/backoffice/flags');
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
            location: _identity,
            flagsRepository: repo,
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
