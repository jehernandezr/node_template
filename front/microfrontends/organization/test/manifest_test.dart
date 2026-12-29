import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mf_organization/mf_organization.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

import 'utils/organization_test_app.dart';

void main() {
  test('manifest id matches package', () {
    expect(organizationManifest.id, const MicrofrontendId('organization'));
    expect(organizationManifest.modes, {ShellMode.demo, ShellMode.live});
  });

  test('every route lives under /organization', () {
    final paths = _absolutePaths(
      organizationManifest.buildRoutes(
        DeferredLibraryLoader().page,
        () => OrganizationTestApp.newScope(),
      ),
    );
    expect(
      paths,
      containsAll([
        '/organization',
        '/organization/invitations',
        '/organization/settings',
      ]),
    );
    for (final path in paths) {
      expect(path, startsWith('/organization'));
    }
  });

  test('declares screens and no lifecycle', () {
    expect(organizationManifest.screens, hasLength(1));
    expect(organizationManifest.hasLifecycle, isFalse);
  });

  test('requires reading the members', () {
    final now = DateTime.utc(2026, 1, 1);
    expect(
      organizationManifest.access.allows(SessionBuilder().build(), now: now),
      isFalse,
    );
    expect(
      organizationManifest.access.allows(OrganizationTestApp.admin(), now: now),
      isTrue,
    );
  });

  test('the manifest does not import data, screens or l10n eagerly', () {
    final pending = [File('lib/mf_organization.dart')];
    final seen = <String>{};
    while (pending.isNotEmpty) {
      final file = pending.removeLast();
      if (!seen.add(file.path)) continue;
      for (final uri in _eagerImports(file.readAsStringSync())) {
        if (uri.startsWith('package:mf_organization/')) {
          pending.add(
            File('lib/${uri.substring('package:mf_organization/'.length)}'),
          );
        } else if (!uri.contains(':')) {
          pending.add(File.fromUri(file.uri.resolve(uri)));
        }
      }
    }
    expect(seen, contains('lib/mf_organization.dart'));
    for (final path in seen) {
      for (final forbidden in ['/data/', '/screens/', '/l10n/']) {
        expect(path, isNot(contains(forbidden)), reason: path);
      }
    }
  });

  test('screens are imported as deferred', () {
    final source = File('lib/mf_organization.dart').readAsStringSync();
    expect(source, contains("screens.dart' deferred as screens"));
  });
}

/// URIs of the imports and exports of [source] that are not deferred.
Iterable<String> _eagerImports(String source) sync* {
  final directive = RegExp(
    r'''^\s*(?:import|export)\s+['"]([^'"]+)['"]([^;]*);''',
    multiLine: true,
  );
  for (final match in directive.allMatches(source)) {
    if ((match.group(2) ?? '').contains('deferred')) continue;
    yield match.group(1)!;
  }
}

/// Absolute paths of [routes] and their children. Nested paths are relative.
List<String> _absolutePaths(List<RouteBase> routes, [String parent = '']) => [
  for (final route in routes.whereType<GoRoute>()) ...[
    _join(parent, route.path),
    ..._absolutePaths(route.routes, _join(parent, route.path)),
  ],
];

String _join(String parent, String path) =>
    path.startsWith('/') ? path : '$parent/$path';
