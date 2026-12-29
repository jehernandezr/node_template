import 'package:contracts/contracts.dart'
    hide SagaStatus, SagaStep, SagaStepStatus;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/fake_backoffice_repository.dart';
import 'package:mf_backoffice/src/screens/saga_detail_controller.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/gated_backoffice_repository.dart';

void main() {
  late FakeClock clock;
  late DemoBehavior behavior;
  late FakeBackofficeRepository fake;

  setUp(() {
    clock = FakeClock(DateTime.utc(2026, 11, 15, 12));
    behavior = DemoBehavior(clock: clock.now);
    fake = FakeBackofficeRepository(behavior: behavior);
  });

  group(SagaDetailController, () {
    test('loads the saga with its steps', () async {
      final controller = SagaDetailController(fake, sagaId: 's-102');
      addTearDown(controller.dispose);

      await controller.start();

      final saga = (controller.detail as AsyncData<Saga?>).value;
      expect(saga?.id, 's-102');
      expect(saga?.steps, isNotEmpty);
    });

    test('an unknown saga loads with a null saga', () async {
      final controller = SagaDetailController(fake, sagaId: 's-999');
      addTearDown(controller.dispose);

      await controller.start();

      expect((controller.detail as AsyncData<Saga?>).value, isNull);
    });

    test('resolving the saga reloads it resolved at the clock time', () async {
      final controller = SagaDetailController(fake, sagaId: 's-102');
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.apply(
        _loaded(controller),
        SagaManualAction.markResolved,
        'ok',
      );

      expect(result, isA<ActionSucceeded<void>>());
      final saga = _loaded(controller);
      expect(saga.status, SagaStatus.resolved);
      expect(saga.updatedAt, clock.now());
    });

    test(
      'a blank reason fails with validation required and keeps the data',
      () async {
        final controller = SagaDetailController(fake, sagaId: 's-102');
        addTearDown(controller.dispose);
        await controller.start();

        final result = await controller.apply(
          _loaded(controller),
          SagaManualAction.markResolved,
          '   ',
        );

        expect(result, isA<ActionFailed<void>>());
        final error = (result as ActionFailed<void>).error;
        expect(error, isA<ApiErrorException>());
        expect(
          (error as ApiErrorException).problem.code,
          PlatformErrorCode.validationRequired.code,
        );
        expect(controller.detail, isA<AsyncData<Saga?>>());
      },
    );

    test('a scheduled failure of the action gives ActionFailed', () async {
      behavior.failNext(
        ApiErrorException(ProblemFixtures.unavailable()),
        operation: BackofficeOperation.applySagaAction,
      );
      final controller = SagaDetailController(fake, sagaId: 's-102');
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.apply(
        _loaded(controller),
        SagaManualAction.retryStep,
        'reintento',
      );

      expect(result, isA<ActionFailed<void>>());
    });

    test('a second action while one runs is skipped', () async {
      final gated = GatedBackofficeRepository(fake);
      final gate = gated.holdNext(BackofficeOperation.applySagaAction);
      final controller = SagaDetailController(gated, sagaId: 's-102');
      addTearDown(controller.dispose);
      await controller.start();

      final first = controller.apply(
        _loaded(controller),
        SagaManualAction.retryStep,
        'primero',
      );

      expect(controller.isBusy, isTrue);
      final second = await controller.apply(
        _loaded(controller),
        SagaManualAction.markResolved,
        'segundo',
      );
      expect(second, isA<ActionSkipped<void>>());

      gate.complete();
      expect(await first, isA<ActionSucceeded<void>>());
      expect(controller.isBusy, isFalse);
    });

    test('disposing before a held action finishes does not throw', () async {
      final gated = GatedBackofficeRepository(fake);
      final gate = gated.holdNext(BackofficeOperation.applySagaAction);
      final controller = SagaDetailController(gated, sagaId: 's-102');
      await controller.start();

      final pending = controller.apply(
        _loaded(controller),
        SagaManualAction.retryStep,
        'motivo',
      );
      controller.dispose();
      gate.complete();

      await pending;
    });
  });
}

Saga _loaded(SagaDetailController controller) =>
    (controller.detail as AsyncData<Saga?>).value!;
