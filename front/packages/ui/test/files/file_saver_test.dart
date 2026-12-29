import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ui/ui.dart';

void main() {
  testWidgets('outside the browser a file and a link go to the clipboard', (
    tester,
  ) async {
    final copied = <Object?>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') {
          copied.add((call.arguments as Map<Object?, Object?>)['text']);
        }
        return null;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      ),
    );
    const saver = PlatformFileSaver();

    final file = await saver.saveText(
      fileName: 'report.csv',
      contentType: 'text/csv',
      content: 'a,b',
    );
    final link = await saver.openLink(Uri.parse('https://files.example.com/x'));

    expect([file, link], [SaveOutcome.copied, SaveOutcome.copied]);
    expect(copied, ['a,b', 'https://files.example.com/x']);
  });
}
