import 'package:flutter_test/flutter_test.dart';

/// Checks the tap target, label and contrast guidelines on what is pumped.
/// It opens its own semantics handle and releases it even when a guideline
/// fails, so the check never passes on a tree without semantics.
Future<void> expectMeetsGuidelines(WidgetTester tester) async {
  final handle = tester.ensureSemantics();
  try {
    await tester.pump();
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    await expectLater(tester, meetsGuideline(textContrastGuideline));
  } finally {
    handle.dispose();
  }
}

/// Sets the text scale to [scale] for the rest of the test.
void useTextScale(WidgetTester tester, double scale) {
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
}
