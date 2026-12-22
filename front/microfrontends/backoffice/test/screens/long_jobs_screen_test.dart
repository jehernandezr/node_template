import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_backoffice/mf_backoffice.dart';
import 'package:mf_backoffice/src/data/fake_scheduled_jobs_repository.dart';
import 'package:mf_backoffice/src/l10n/generated/backoffice_localizations.dart';
import 'package:mf_backoffice/src/screens/long_jobs_screen.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/backoffice_harness.dart';

final _es = lookupBackofficeLocalizations(const Locale('es'));

const _billing = '/backoffice/long-jobs/billing';

Finder get _cancelRunning =>
    find.byKey(const ValueKey('long-jobs-cancel-long-2'));

void main() {
  late BackofficeHarness harness;
  late FakeScheduledJobsRepository repo;

  setUp(() {
    harness = BackofficeHarness();
    repo = FakeScheduledJobsRepository(
      behavior: DemoBehavior(clock: harness.clock.now),
    );
  });

  group(LongJobsScreen, () {
    testWidgets('asks for a service and opens its long jobs', (tester) async {
      final mounted = await harness.pump(
        tester,
        location: '/backoffice/long-jobs',
        jobsRepository: repo,
      );

      expect(find.text(_es.longJobsSelectService), findsOneWidget);
      await tester.tap(find.byKey(const Key('long-jobs-service-billing')));
      await tester.pumpAndSettle();

      expect(mounted.location.path, _billing);
      expect(find.text(_es.longJobsProgress(420, 1000)), findsOneWidget);
      expect(
        find.text(
          _es.longJobsHeading('billing.usage-export', _es.longJobsSucceeded),
        ),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('long-jobs-cancel-long-1')),
        findsNothing,
      );
    });

    testWidgets('a super admin cancels a running job with a reason', (
      tester,
    ) async {
      await harness.pump(tester, location: _billing, jobsRepository: repo);

      await tester.tap(_cancelRunning);
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('reason-field')),
        'wrong month',
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('reason-confirm')));
      await tester.pumpAndSettle();

      expect(find.text(_es.longJobsCancelled), findsOneWidget);
      expect(
        find.text(
          _es.longJobsHeading(
            'billing.monthly-statements',
            _es.longJobsCancelledState,
          ),
        ),
        findsOneWidget,
      );
      expect(_cancelRunning, findsNothing);
    });

    testWidgets('support reads the jobs but cannot cancel one', (tester) async {
      await harness.pump(
        tester,
        location: _billing,
        jobsRepository: repo,
        session: harness.platformUser({PlatformRole.support}),
      );

      expect(find.text(_es.longJobsProgress(420, 1000)), findsOneWidget);
      expect(_cancelRunning, findsNothing);
    });

    testWidgets('a service without long jobs says so', (tester) async {
      await harness.pump(
        tester,
        location: '/backoffice/long-jobs/identity',
        jobsRepository: repo,
      );

      expect(find.text(_es.longJobsEmpty), findsOneWidget);
    });

    testWidgets('the live manifest serves the long jobs', (tester) async {
      await harness.pump(
        tester,
        location: _billing,
        manifest: backofficeLiveManifest,
        jobsRepository: repo,
      );

      expect(find.text(_es.longJobsProgress(420, 1000)), findsOneWidget);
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
            location: _billing,
            jobsRepository: repo,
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
