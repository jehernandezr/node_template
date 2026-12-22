import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/fake_scheduled_jobs_repository.dart';
import 'package:mf_backoffice/src/screens/jobs_controller.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

const _service = 'files';
const _job = 'files.expire-abandoned-uploads';

void main() {
  late FakeScheduledJobsRepository fake;

  setUp(() {
    fake = FakeScheduledJobsRepository(
      behavior: DemoBehavior(clock: FakeClock().now),
    );
  });

  group(JobsController, () {
    test('without a job loads the services and no runs', () async {
      final controller = JobsController(fake);
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.runs, isNull);
      expect(controller.services.valueOrNull?.map((entry) => entry.service), [
        'identity',
        'files',
        'reports',
      ]);
    });

    test('with a job loads its runs', () async {
      final controller = JobsController(fake, service: _service, job: _job);
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.runs?.valueOrNull, hasLength(1));
    });

    test('a run without a job is skipped', () async {
      final controller = JobsController(fake);
      addTearDown(controller.dispose);

      expect(
        await controller.runNow('check'),
        isA<ActionSkipped<JobRunStart>>(),
      );
    });

    test('a started run reloads the runs with the manual one first', () async {
      final controller = JobsController(fake, service: _service, job: _job);
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.runNow('check');

      expect(
        result,
        isA<ActionSucceeded<JobRunStart>>().having(
          (r) => r.value,
          'value',
          JobRunStart.started,
        ),
      );
      expect(controller.runs?.valueOrNull?.first.trigger, JobRunTrigger.manual);
    });
  });
}
