import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../utils/accessibility.dart';
import '../utils/pump.dart';

void main() {
  testWidgets('fails a tap target without a label with semantics off', (
    tester,
  ) async {
    await pumpApp(
      tester,
      Center(
        child: GestureDetector(
          onTap: () {},
          child: const SizedBox(width: 48, height: 48),
        ),
      ),
    );

    Object? failure;
    try {
      await expectMeetsGuidelines(tester);
    } on TestFailure catch (error) {
      failure = error;
    }

    expect(failure, isA<TestFailure>());
    expect(tester.binding.semanticsEnabled, isFalse);
  }, semanticsEnabled: false);

  testWidgets('passes a labelled tap target', (tester) async {
    await pumpApp(
      tester,
      Center(
        child: IconButton(
          tooltip: 'Abrir',
          onPressed: () {},
          icon: const Icon(Icons.open_in_new),
        ),
      ),
    );

    await expectMeetsGuidelines(tester);
  }, semanticsEnabled: false);
}
