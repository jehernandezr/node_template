import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:mf_account/src/data/fake_account_repository.dart';
import 'package:mf_account/src/screens/agreements_controller.dart';
import 'package:mf_account/src/shared/enums/account_enums.dart';
import 'package:mf_account/src/shared/types/account_types.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

/// Holds both agreement listings until the test completes them, and records
/// the order in which they were requested.
final class _GatedAgreementsRepository extends FakeAccountRepository {
  final Completer<List<Agreement>> pending = Completer();
  final Completer<List<AgreementAcceptance>> accepted = Completer();
  final List<AccountOperation> requested = [];

  @override
  Future<List<Agreement>> listPendingAgreements() {
    requested.add(AccountOperation.listPendingAgreements);
    return pending.future;
  }

  @override
  Future<List<AgreementAcceptance>> listAcceptedAgreements() {
    requested.add(AccountOperation.listAcceptedAgreements);
    return accepted.future;
  }
}

void main() {
  group(AgreementsController, () {
    test('loads the pending and the accepted agreements', () async {
      final controller = AgreementsController(
        FakeAccountRepository(),
        saver: RecordingFileSaver(),
      );
      addTearDown(controller.dispose);

      await controller.start();

      final overview = controller.agreements.valueOrNull!;
      expect(overview.pending, hasLength(2));
      expect(overview.accepted, hasLength(2));
    });

    test('a failed load is an error', () async {
      final behavior = DemoBehavior()
        ..failNext(
          const FakeFailure(),
          operation: AccountOperation.listPendingAgreements,
        );
      final controller = AgreementsController(
        FakeAccountRepository(behavior: behavior),
        saver: RecordingFileSaver(),
      );
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.agreements, isA<AsyncError<AgreementsOverview>>());
    });

    test('a failed history load is an error too', () async {
      final behavior = DemoBehavior()
        ..failNext(
          const FakeFailure(),
          operation: AccountOperation.listAcceptedAgreements,
        );
      final controller = AgreementsController(
        FakeAccountRepository(behavior: behavior),
        saver: RecordingFileSaver(),
      );
      addTearDown(controller.dispose);

      await controller.start();

      expect(controller.agreements, isA<AsyncError<AgreementsOverview>>());
    });

    test('both lists are requested before either one answers', () async {
      final repository = _GatedAgreementsRepository();
      final controller = AgreementsController(
        repository,
        saver: RecordingFileSaver(),
      );
      addTearDown(controller.dispose);

      final loading = controller.start();
      await pumpEventQueue();

      expect(repository.pending.isCompleted, isFalse);
      expect(repository.requested, [
        AccountOperation.listPendingAgreements,
        AccountOperation.listAcceptedAgreements,
      ]);
      repository.pending.complete(const []);
      repository.accepted.complete(const []);
      await loading;
      expect(controller.agreements, isA<AsyncData<AgreementsOverview>>());
    });

    test('accepting moves the agreement to the history', () async {
      final controller = AgreementsController(
        FakeAccountRepository(),
        saver: RecordingFileSaver(),
      );
      addTearDown(controller.dispose);
      await controller.start();
      final privacy = controller.agreements.valueOrNull!.pending.first;

      final result = await controller.accept(privacy);
      await pumpEventQueue();

      expect(result, isA<ActionSucceeded<void>>());
      final overview = controller.agreements.valueOrNull!;
      expect(overview.pending, hasLength(1));
      expect(overview.accepted.first.agreementId, privacy.id);
    });

    test('a code agreement needs the emailed code', () async {
      final controller = AgreementsController(
        FakeAccountRepository(),
        saver: RecordingFileSaver(),
      );
      addTearDown(controller.dispose);
      await controller.start();
      final marketing = controller.agreements.valueOrNull!.pending.last;

      final sent = await controller.sendCode(marketing);
      final wrong = await controller.accept(
        marketing,
        code: (codeId: FakeAccountRepository.sampleCodeId, code: '000000'),
      );
      final right = await controller.accept(
        marketing,
        code: (
          codeId: (sent as ActionSucceeded<String>).value,
          code: FakeAccountRepository.sampleCode,
        ),
      );

      expect((wrong as ActionFailed<void>).error, isA<CodeRejectedException>());
      expect(right, isA<ActionSucceeded<void>>());
    });

    test('accepting an agreement that is not pending fails', () async {
      final controller = AgreementsController(
        FakeAccountRepository(),
        saver: RecordingFileSaver(),
      );
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.accept(
        const Agreement(
          id: 'no-existe',
          title: 'x',
          version: '1',
          versionId: 'v',
          sha256: 's',
          required: false,
        ),
      );

      expect(result, isA<ActionFailed<void>>());
      expect(
        (result as ActionFailed<void>).error,
        isA<AgreementNotPendingException>(),
      );
    });

    test(
      'withdrawing keeps the acceptance, marked withdrawn by the demo clock',
      () async {
        final clock = FakeClock(DateTime.utc(2030, 5, 1));
        final controller = AgreementsController(
          FakeAccountRepository(behavior: DemoBehavior(clock: clock.now)),
          saver: RecordingFileSaver(),
        );
        addTearDown(controller.dispose);
        await controller.start();
        final analytics = controller.agreements.valueOrNull!.accepted.last;

        final result = await controller.withdraw(analytics);
        await pumpEventQueue();

        expect(result, isA<ActionSucceeded<void>>());
        final withdrawn = controller.agreements.valueOrNull!.accepted.last;
        expect(withdrawn.revokedAt, DateTime.utc(2030, 5, 1));
        expect(withdrawn.withdrawable, isFalse);
      },
    );

    test('hands the link of a document to the saver', () async {
      final saver = RecordingFileSaver(outcome: SaveOutcome.copied);
      final controller = AgreementsController(
        FakeAccountRepository(),
        saver: saver,
      );
      addTearDown(controller.dispose);
      await controller.start();
      final privacy = controller.agreements.valueOrNull!.pending.first;

      final result = await controller.openFile(privacy.fileId!);

      expect(
        (result as ActionSucceeded<SaveOutcome>).value,
        SaveOutcome.copied,
      );
      expect(saver.openedLinks.single.path, '/demo/file-privacy-2');
    });
  });
}
