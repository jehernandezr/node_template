import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/fake_feature_flags_repository.dart';
import 'package:mf_backoffice/src/screens/flags_controller.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

const _rule = FlagRuleView(flag: 'dark_mode', enabled: true, rolloutPercent: 5);

void main() {
  late FakeFeatureFlagsRepository fake;

  setUp(() {
    fake = FakeFeatureFlagsRepository(
      behavior: DemoBehavior(clock: FakeClock().now),
    );
  });

  group(FlagsController, () {
    test('without a service loads nothing', () async {
      final controller = FlagsController(fake);
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.flags, isNull);
    });

    test('a change without a service is skipped', () async {
      final controller = FlagsController(fake);
      addTearDown(controller.dispose);

      expect(
        await controller.save(_rule, 'why'),
        isA<ActionSkipped<FlagChange>>(),
      );
    });

    test('a stored rule shows after the reload', () async {
      final controller = FlagsController(fake, service: 'identity');
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.save(_rule, 'why');

      expect(result, isA<ActionSucceeded<FlagChange>>());
      expect(
        controller.flags?.valueOrNull?.flags.map((rule) => rule.flag),
        contains('dark_mode'),
      );
    });

    test('a read-only service answers read-only', () async {
      final controller = FlagsController(fake, service: 'reports');
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.remove('pdf_export', 'why');

      expect(
        result,
        isA<ActionSucceeded<FlagChange>>().having(
          (success) => success.value,
          'value',
          FlagChange.readOnly,
        ),
      );
    });
  });
}
