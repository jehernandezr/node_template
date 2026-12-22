import 'package:contracts/contracts.dart' show ApiErrorException;

import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/fake_agreements_repository.dart';
import 'package:mf_backoffice/src/screens/agreements_controller.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

AgreementDraft _draft(String key) => AgreementDraft(
  key: key,
  title: 'Privacy',
  type: 'privacy_policy',
  subject: 'user',
  blocking: true,
  revocable: false,
  method: 'click',
  fileId: 'f-1',
  sha256: 'sha',
  language: 'es',
  effectiveAt: DateTime.utc(2026, 2),
  major: true,
  graceDays: 0,
);

void main() {
  late DemoBehavior behavior;
  late FakeAgreementsRepository fake;

  setUp(() {
    behavior = DemoBehavior(clock: FakeClock().now);
    fake = FakeAgreementsRepository(behavior: behavior);
  });

  group(AgreementsController, () {
    test('loads the agreements', () async {
      final controller = AgreementsController(fake);
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.agreements.valueOrNull?.single.key, 'terms');
    });

    test('a published version shows after the reload', () async {
      final controller = AgreementsController(fake);
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.publish(_draft('terms'));

      expect(
        result,
        isA<ActionSucceeded<AgreementVersionSummary>>().having(
          (r) => r.value.version,
          'version',
          2,
        ),
      );
      expect(controller.agreements.valueOrNull?.single.versions, hasLength(2));
    });

    test('a failed publication keeps the list', () async {
      final controller = AgreementsController(fake);
      addTearDown(controller.dispose);
      await controller.start();
      behavior.failNext(
        ApiErrorException(ProblemFixtures.unavailable()),
        operation: BackofficeOperation.publishAgreementVersion,
      );

      final result = await controller.publish(_draft('privacy'));

      expect(result, isA<ActionFailed<AgreementVersionSummary>>());
      expect(controller.agreements.valueOrNull, hasLength(1));
    });
  });
}
