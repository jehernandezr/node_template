import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mf_webhooks/mf_webhooks.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

import 'utils/webhooks_test_app.dart';

void main() {
  test('manifest id matches package', () {
    expect(webhooksManifest.id, const MicrofrontendId('webhooks'));
    expect(webhooksManifest.modes, {ShellMode.demo, ShellMode.live});
  });

  test('every route lives under /webhooks', () {
    final paths = _absolutePaths(
      webhooksManifest.buildRoutes(
        DeferredLibraryLoader().page,
        () => WebhooksTestApp.newScope(),
      ),
    );
    expect(paths, containsAll(['/webhooks', '/webhooks/:id']));
    for (final path in paths) {
      expect(path, startsWith('/webhooks'));
    }
  });

  test('declares screens and no lifecycle', () {
    expect(webhooksManifest.screens, hasLength(1));
    expect(webhooksManifest.hasLifecycle, isFalse);
  });

  test('requires the permission, the plan feature and a recent factor', () {
    final now = DateTime.utc(2026, 1, 1);
    SessionBuilder manager() => SessionBuilder()
        .withPermissions({Permission.webhooksManage})
        .withFeatures({PlanFeature.webhooks});

    bool allows(SessionBuilder builder) =>
        webhooksManifest.access.allows(builder.build(), now: now);

    expect(allows(manager().mfaVerifiedAt(now)), isTrue);
    expect(allows(manager()), isFalse);
    expect(
      allows(manager().mfaVerifiedAt(now.subtract(const Duration(days: 1)))),
      isFalse,
    );
    expect(
      allows(
        SessionBuilder()
            .withPermissions({Permission.webhooksManage})
            .mfaVerifiedAt(now),
      ),
      isFalse,
    );
    expect(
      allows(
        SessionBuilder()
            .withFeatures({PlanFeature.webhooks})
            .mfaVerifiedAt(now),
      ),
      isFalse,
    );
  });

  test('the manifest does not import data, screens or l10n eagerly', () {
    final pending = [File('lib/mf_webhooks.dart')];
    final seen = <String>{};
    while (pending.isNotEmpty) {
      final file = pending.removeLast();
      if (!seen.add(file.path)) continue;
      for (final uri in _eagerImports(file.readAsStringSync())) {
        if (uri.startsWith('package:mf_webhooks/')) {
          pending.add(
            File('lib/${uri.substring('package:mf_webhooks/'.length)}'),
          );
        } else if (!uri.contains(':')) {
          pending.add(File.fromUri(file.uri.resolve(uri)));
        }
      }
    }
    expect(seen, contains('lib/mf_webhooks.dart'));
    for (final path in seen) {
      for (final forbidden in ['/data/', '/screens/', '/l10n/']) {
        expect(path, isNot(contains(forbidden)), reason: path);
      }
    }
  });

  test('screens are imported as deferred', () {
    final source = File('lib/mf_webhooks.dart').readAsStringSync();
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
