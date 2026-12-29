import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';

const _maxAge = Duration(minutes: 10);
final _rule = AccessRule.mfa(_maxAge);

final class _Clock {
  DateTime value = DateTime.utc(2026, 1, 1);

  DateTime now() => value;
}

final class _StepUp {
  _StepUp({this.answer = true});

  final bool answer;
  int calls = 0;

  Future<bool> call() async {
    calls++;
    return answer;
  }
}

UserSession _session(_Clock clock, {required bool mfaFresh}) => UserSession(
  userId: 'u1',
  tenantId: 't1',
  mfaVerifiedAt: mfaFresh ? clock.now() : null,
);

void main() {
  group(StepUpGate, () {
    StepUpGate gateFor(
      _StepUp stepUp,
      _Clock clock, {
      required bool mfaFresh,
    }) => StepUpGate(
      rule: _rule,
      session: ValueNotifier(_session(clock, mfaFresh: mfaFresh)),
      clock: clock.now,
      request: stepUp.call,
    );

    test('a fresh second factor passes without asking', () async {
      final clock = _Clock();
      final stepUp = _StepUp();

      final allowed = await gateFor(stepUp, clock, mfaFresh: true).ensure();

      expect(allowed, isTrue);
      expect(stepUp.calls, 0);
    });

    test('without a second factor it asks the shell', () async {
      final clock = _Clock();
      final stepUp = _StepUp();

      final allowed = await gateFor(stepUp, clock, mfaFresh: false).ensure();

      expect(allowed, isTrue);
      expect(stepUp.calls, 1);
    });

    test('a declined step-up keeps the action blocked', () async {
      final clock = _Clock();
      final stepUp = _StepUp(answer: false);

      final allowed = await gateFor(stepUp, clock, mfaFresh: false).ensure();

      expect(allowed, isFalse);
    });

    test('an expired second factor asks the shell again', () async {
      final clock = _Clock();
      final stepUp = _StepUp();
      final gate = gateFor(stepUp, clock, mfaFresh: true);

      clock.value = clock.value.add(_maxAge + const Duration(minutes: 1));
      await gate.ensure();

      expect(stepUp.calls, 1);
    });

    testWidgets('fromContext reads the session of the shell scope', (
      tester,
    ) async {
      final clock = _Clock();
      late BuildContext captured;
      await tester.pumpWidget(
        ShellAccessScope(
          session: ValueNotifier(_session(clock, mfaFresh: true)),
          clock: clock.now,
          child: Builder(
            builder: (context) {
              captured = context;
              return const SizedBox();
            },
          ),
        ),
      );
      final stepUp = _StepUp();

      final gate = StepUpGate.fromContext(
        captured,
        rule: _rule,
        request: stepUp.call,
      );

      expect(await gate.ensure(), isTrue);
      expect(stepUp.calls, 0);
    });

    testWidgets('fromContext without a shell scope is a state error', (
      tester,
    ) async {
      late BuildContext captured;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              captured = context;
              return const SizedBox();
            },
          ),
        ),
      );

      expect(
        () => StepUpGate.fromContext(
          captured,
          rule: _rule,
          request: _StepUp().call,
        ),
        throwsStateError,
      );
    });
  });
}
