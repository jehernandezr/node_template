import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import '../utils/organization_test_app.dart';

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

  test('the Spanish strings come from OrganizationLocalizations', () {
    expect(OrganizationTestApp.es.screenTitle, isNotEmpty);
    expect(OrganizationTestApp.es.loadError, isNotEmpty);
  });

  test('the English strings come from OrganizationLocalizations', () {
    expect(OrganizationTestApp.en.screenTitle, isNotEmpty);
    expect(
      OrganizationTestApp.en.loadError,
      isNot(OrganizationTestApp.es.loadError),
    );
  });
}
