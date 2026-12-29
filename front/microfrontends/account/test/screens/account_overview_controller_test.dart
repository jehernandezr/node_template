import 'package:flutter_test/flutter_test.dart';
import 'package:mf_account/src/data/fake_account_repository.dart';
import 'package:mf_account/src/screens/account_overview_controller.dart';
import 'package:mf_account/src/shared/enums/account_enums.dart';
import 'package:mf_account/src/shared/types/account_types.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/recording_step_up.dart';
import '../utils/test_app.dart';

void main() {
  group(AccountOverviewController, () {
    test('start loads the sample profile', () async {
      final controller = AccountOverviewController(
        FakeAccountRepository(),
        stepUp: testStepUpGate(),
      );
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.profile.valueOrNull?.name, 'Ana Pérez');
    });

    test('a failed profile load becomes an error', () async {
      final behavior = DemoBehavior()
        ..failNext(
          const FakeFailure(),
          operation: AccountOperation.loadProfile,
        );
      final controller = AccountOverviewController(
        FakeAccountRepository(behavior: behavior),
        stepUp: testStepUpGate(),
      );
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.profile, isA<AsyncError<AccountProfile>>());
    });

    test('renaming reloads the profile with the new name', () async {
      final controller = AccountOverviewController(
        FakeAccountRepository(),
        stepUp: testStepUpGate(),
      );
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.rename('Ana María');
      await pumpEventQueue();

      expect(result, isA<ActionSucceeded<void>>());
      expect(controller.profile.valueOrNull?.name, 'Ana María');
    });

    test('the emailed code confirms the new address', () async {
      final stepUp = RecordingStepUp();
      final controller = AccountOverviewController(
        FakeAccountRepository(),
        stepUp: testStepUpGate(request: stepUp.call),
      );
      addTearDown(controller.dispose);
      await controller.start();

      final sent = await controller.requestEmailChange('ana@nuevo.com');
      final wrong = await controller.confirmEmailChange('000000');
      final right = await controller.confirmEmailChange(
        FakeAccountRepository.sampleCode,
      );
      await pumpEventQueue();

      expect(stepUp.calls, 1);
      expect(sent, isA<ActionSucceeded<void>>());
      expect((wrong as ActionFailed<void>).error, isA<CodeRejectedException>());
      expect(right, isA<ActionSucceeded<void>>());
      expect(controller.profile.valueOrNull?.email, 'ana@nuevo.com');
    });

    test('deleting the account asks for a step-up first', () async {
      final stepUp = RecordingStepUp();
      final controller = AccountOverviewController(
        FakeAccountRepository(),
        stepUp: testStepUpGate(request: stepUp.call),
      );
      addTearDown(controller.dispose);

      final result = await controller.deleteAccount();

      expect(stepUp.calls, 1);
      expect(result, isA<ActionSucceeded<void>>());
    });

    test('a declined step-up skips the email change', () async {
      final controller = AccountOverviewController(
        FakeAccountRepository(),
        stepUp: testStepUpGate(request: RecordingStepUp(answer: false).call),
      );
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.requestEmailChange('ana@nuevo.com');

      expect(result, isA<ActionSkipped<void>>());
    });
  });
}
