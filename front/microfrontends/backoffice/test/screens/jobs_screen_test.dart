import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mf_backoffice/mf_backoffice.dart';
import 'package:mf_backoffice/src/data/fake_scheduled_jobs_repository.dart';
import 'package:mf_backoffice/src/l10n/generated/backoffice_localizations.dart';
import 'package:mf_backoffice/src/screens/jobs_screen.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/backoffice_harness.dart';

final _es = lookupBackofficeLocalizations(const Locale('es'));

const _jobPath = '/backoffice/jobs/files/files.expire-abandoned-uploads';

Finder get _runNow => find.byKey(const Key('jobs-run-now'));

void main() {
  late BackofficeHarness harness;
  late FakeScheduledJobsRepository repo;

  setUp(() {
    harness = BackofficeHarness();
    repo = FakeScheduledJobsRepository(
      behavior: DemoBehavior(clock: harness.clock.now),
    );
  });

  group(JobsScreen, () {
    testWidgets('lists the jobs of every service and asks for a selection', (
      tester,
    ) async {
      await harness.pump(
        tester,
        location: '/backoffice/jobs',
        jobsRepository: repo,
      );

      expect(find.text('identity.erase-unclaimed-guests'), findsOneWidget);
      expect(find.text('files.report-storage-usage'), findsOneWidget);
      expect(find.text(_es.jobsServiceUnavailable('reports')), findsOneWidget);
      expect(find.text(_es.jobsEveryMinutes(60)), findsNWidgets(2));
      expect(find.text(_es.jobsSelectJob), findsOneWidget);
    });

    testWidgets('opening a job lists its runs', (tester) async {
      final mounted = await harness.pump(
        tester,
        location: '/backoffice/jobs',
        jobsRepository: repo,
      );
      await tester.tap(
        find.byKey(const ValueKey('jobs-job-files.expire-abandoned-uploads')),
      );
      await tester.pumpAndSettle();

      expect(mounted.location.path, _jobPath);
      expect(find.text(_es.jobsRunFailedItems(3)), findsOneWidget);
    });

    testWidgets('a manual run with a reason shows as started', (tester) async {
      await harness.pump(tester, location: _jobPath, jobsRepository: repo);

      await tester.tap(_runNow);
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('reason-field')), 'retry');
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('reason-confirm')));
      await tester.pumpAndSettle();

      expect(find.text(_es.jobsRunStarted), findsOneWidget);
      expect(find.byKey(const ValueKey('jobs-run-manual-1')), findsOneWidget);
    });

    testWidgets('support reads the runs but cannot run a job', (tester) async {
      await harness.pump(
        tester,
        location: _jobPath,
        jobsRepository: repo,
        session: harness.platformUser({PlatformRole.support}),
      );

      expect(find.text(_es.jobsRunFailedItems(3)), findsOneWidget);
      expect(_runNow, findsNothing);
    });

    testWidgets('the live company list links to the jobs', (tester) async {
      final mounted = await harness.pump(
        tester,
        location: '/backoffice',
        manifest: backofficeLiveManifest,
        jobsRepository: repo,
      );

      await tester.tap(find.byKey(const Key('tenants-open-jobs')));
      await tester.pumpAndSettle();

      expect(mounted.location.path, '/backoffice/jobs');
      expect(find.text('files.report-storage-usage'), findsOneWidget);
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
            location: _jobPath,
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
