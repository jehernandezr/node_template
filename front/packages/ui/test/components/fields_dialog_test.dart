import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ui/ui.dart';

import '../utils/pump.dart';

Future<List<String>?> _open(WidgetTester tester, FieldsDialog dialog) async {
  List<String>? popped;
  await pumpApp(
    tester,
    Builder(
      builder: (context) => TextButton(
        onPressed: () async => popped = await showDialog<List<String>>(
          context: context,
          builder: (_) => dialog,
        ),
        child: const Text('open'),
      ),
    ),
  );
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
  return popped;
}

void main() {
  testWidgets('pops the trimmed values, keeping hidden ones as typed', (
    tester,
  ) async {
    List<String>? popped;
    await pumpApp(
      tester,
      Builder(
        builder: (context) => TextButton(
          onPressed: () async => popped = await showDialog<List<String>>(
            context: context,
            builder: (_) => const FieldsDialog(
              title: 'Edit',
              submitLabel: 'Save',
              fields: [
                DialogField(key: 'name', label: 'Name'),
                DialogField(key: 'secret', label: 'Secret', obscure: true),
              ],
            ),
          ),
          child: const Text('open'),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('name')), '  Ana  ');
    await tester.enterText(find.byKey(const Key('secret')), ' pass ');
    await tester.pumpAndSettle();
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(popped, ['Ana', ' pass ']);
  });

  testWidgets('keeps the button off until every field is valid', (
    tester,
  ) async {
    await _open(
      tester,
      FieldsDialog(
        title: 'Code',
        submitLabel: 'Send',
        fields: [
          DialogField(
            key: 'code',
            label: 'Code',
            isValid: (value) => value.length == 6,
          ),
        ],
      ),
    );
    AppButton button() => tester.widget(find.widgetWithText(AppButton, 'Send'));
    expect(button().onPressed, isNull);
    await tester.enterText(find.byKey(const Key('code')), '123456');
    await tester.pumpAndSettle();
    expect(button().onPressed, isNotNull);
  });

  testWidgets('without fields it is a confirmation', (tester) async {
    await _open(
      tester,
      const FieldsDialog(
        title: 'Delete',
        message: 'This cannot be undone.',
        submitLabel: 'Delete',
      ),
    );
    expect(find.text('This cannot be undone.'), findsOneWidget);
    expect(
      tester
          .widget<AppButton>(find.widgetWithText(AppButton, 'Delete'))
          .onPressed,
      isNotNull,
    );
  });
}
