import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import '../utils/webhooks_test_app.dart';

Set<String> _keysOf(String path) =>
    (jsonDecode(File(path).readAsStringSync()) as Map<String, dynamic>).keys
        .where((key) => !key.startsWith('@'))
        .toSet();

void main() {
  test('es and en declare the same keys', () {
    expect(
      _keysOf('lib/src/l10n/app_en.arb'),
      _keysOf('lib/src/l10n/app_es.arb'),
    );
  });

  test('the Spanish strings come from WebhooksLocalizations', () {
    expect(WebhooksTestApp.es.screenTitle, isNotEmpty);
    expect(WebhooksTestApp.es.loadError, isNotEmpty);
  });

  test('the English strings come from WebhooksLocalizations', () {
    expect(WebhooksTestApp.en.screenTitle, isNotEmpty);
    expect(WebhooksTestApp.en.loadError, isNot(WebhooksTestApp.es.loadError));
  });
}
