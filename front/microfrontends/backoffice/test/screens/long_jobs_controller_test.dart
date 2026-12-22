import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/fake_scheduled_jobs_repository.dart';
import 'package:mf_backoffice/src/screens/long_jobs_controller.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

void main() {
  late FakeScheduledJobsRepository fake;

  setUp(() {
    fake = FakeScheduledJobsRepository(
      behavior: DemoBehavior(clock: FakeClock().now),
    );
  });

  group(LongJobsController, () {
    test('without a service loads nothing and skips a cancellation', () async {
      final controller = LongJobsController(fake);
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.jobs, isNull);
      expect(
        await controller.cancel('long-2', 'why'),
        isA<ActionSkipped<bool>>(),
      );
    });

    test('lists the long jobs of the service, newest first', () async {
      final controller = LongJobsController(fake, service: 'billing');
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.jobs?.valueOrNull?.map((job) => job.jobId), [
        'long-2',
        'long-1',
      ]);
    });

    test('a cancelled job shows as cancelled after the reload', () async {
      final controller = LongJobsController(fake, service: 'billing');
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.cancel('long-2', 'wrong month');

      expect(result, isA<ActionSucceeded<bool>>());
      expect((result as ActionSucceeded<bool>).value, isTrue);
      expect(
        controller.jobs?.valueOrNull?.first.state,
        LongJobProgressState.cancelled,
      );
    });

    test('a finished job answers that it was not cancelled', () async {
      final controller = LongJobsController(fake, service: 'billing');
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.cancel('long-1', 'why');

      expect((result as ActionSucceeded<bool>).value, isFalse);
    });
  });
}
