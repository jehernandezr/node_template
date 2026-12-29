import 'package:contracts/contracts.dart' show MfaRules;
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mf_backoffice/mf_backoffice.dart';
import 'package:mf_backoffice/src/shared/constants/backoffice_access.dart';
import 'package:shell_core/shell_core.dart';

import 'utils/backoffice_harness.dart';

/// Full path and access rule of every screen, including nested children.
Map<String, AccessRule?> _screens(
  List<ScreenRoute> routes, [
  String parent = '',
]) => {
  for (final route in routes) ...{
    _join(parent, route.path): route.access,
    ..._screens(route.routes, _join(parent, route.path)),
  },
};

String _join(String parent, String path) =>
    path.startsWith('/') ? path : '$parent/$path';

/// Full paths of the [GoRoute]s built from the manifest.
Iterable<String> _goPaths(List<RouteBase> routes, [String parent = '']) sync* {
  for (final route in routes.whereType<GoRoute>()) {
    final full = _join(parent, route.path);
    yield full;
    yield* _goPaths(route.routes, full);
  }
}

void main() {
  final harness = BackofficeHarness();

  test('id, platform and menu', () {
    expect(backofficeManifest.id, const MicrofrontendId('backoffice'));
    expect(backofficeManifest.platforms, {AppPlatform.web});
    expect(backofficeManifest.menu.single.path, '/backoffice');
    expect(
      backofficeManifest.menu.single.label.byLanguage['es'],
      'Administración',
    );
    expect(backofficeManifest.modes, {ShellMode.demo});
    expect(backofficeManifest.hasLifecycle, isFalse);
  });

  test('the live manifest serves the company pages, the sagas, the dead-letter queues, the jobs, the long jobs, the flags, the agreements and the reconciliation only', () {
    expect(backofficeLiveManifest.id, backofficeManifest.id);
    expect(backofficeLiveManifest.modes, {ShellMode.live});
    expect(backofficeLiveManifest.menu.single.path, '/backoffice');
    expect(backofficeLiveManifest.access, BackofficeAccess.microfrontend);
    expect(_screens(backofficeLiveManifest.screens).keys, [
      '/backoffice',
      '/backoffice/tenants',
      '/backoffice/tenants/:id',
      '/backoffice/sagas',
      '/backoffice/sagas/:id',
      '/backoffice/dlq',
      '/backoffice/dlq/:queue',
      '/backoffice/jobs',
      '/backoffice/jobs/:service/:job',
      '/backoffice/long-jobs',
      '/backoffice/long-jobs/:service',
      '/backoffice/flags',
      '/backoffice/flags/:service',
      '/backoffice/agreements',
      '/backoffice/reconciliation',
    ]);
    final routes = backofficeLiveManifest.buildRoutes(
      harness.loader.page,
      harness.newScope,
    );
    expect(
      _goPaths(routes).toList(),
      _screens(backofficeLiveManifest.screens).keys.toList(),
    );
  });

  test('screens are nested under /backoffice', () {
    expect(_screens(backofficeManifest.screens).keys, [
      '/backoffice',
      '/backoffice/tenants',
      '/backoffice/tenants/:id',
      '/backoffice/sagas',
      '/backoffice/sagas/:id',
      '/backoffice/dlq',
      '/backoffice/dlq/:queue',
      '/backoffice/jobs',
      '/backoffice/jobs/:service/:job',
      '/backoffice/long-jobs',
      '/backoffice/long-jobs/:service',
      '/backoffice/flags',
      '/backoffice/flags/:service',
      '/backoffice/agreements',
      '/backoffice/reconciliation',
    ]);
    expect(backofficeManifest.screens, hasLength(1));
  });

  test('buildRoutes yields the same tree as GoRoutes', () {
    final routes = backofficeManifest.buildRoutes(
      harness.loader.page,
      harness.newScope,
    );
    final paths = _goPaths(routes).toList();
    expect(paths, _screens(backofficeManifest.screens).keys.toList());
    for (final path in paths) {
      expect(path, startsWith('/backoffice'));
    }
  });

  test('sagas, dlq, jobs, long jobs and flags are guarded for operations readers; children inherit', () {
    final access = _screens(backofficeManifest.screens);
    expect(access['/backoffice'], isNull);
    expect(access['/backoffice/tenants'], isNull);
    expect(access['/backoffice/tenants/:id'], isNull);
    expect(access['/backoffice/sagas'], same(BackofficeAccess.operationsRead));
    expect(access['/backoffice/dlq'], same(BackofficeAccess.operationsRead));
    expect(access['/backoffice/sagas/:id'], isNull);
    expect(access['/backoffice/dlq/:queue'], isNull);
    expect(access['/backoffice/jobs'], same(BackofficeAccess.operationsRead));
    expect(access['/backoffice/jobs/:service/:job'], isNull);
    expect(
      access['/backoffice/long-jobs'],
      same(BackofficeAccess.operationsRead),
    );
    expect(access['/backoffice/long-jobs/:service'], isNull);
    expect(access['/backoffice/flags'], same(BackofficeAccess.operationsRead));
    expect(access['/backoffice/flags/:service'], isNull);
    expect(access['/backoffice/agreements'], isNull);
    expect(access['/backoffice/reconciliation'], isNull);
  });

  test('the MFA window is the step-up window of the contract', () {
    expect(
      backofficeMfaMaxAge,
      const Duration(minutes: MfaRules.stepUpMaxAgeMinutes),
    );
  });

  group('manifest access', () {
    AccessDecision decide(UserSession session) =>
        backofficeManifest.access.decide(session, now: harness.now);

    for (final role in PlatformRole.values) {
      test('${role.name} with a recent second factor enters', () {
        expect(decide(harness.platformUser({role})), AccessDecision.allowed);
        expect(
          decide(harness.platformUser({role}, mfaAge: backofficeMfaMaxAge)),
          AccessDecision.allowed,
        );
      });

      test('${role.name} without a recent second factor needs a step-up', () {
        expect(
          decide(harness.platformUser({role}, mfaAge: null)),
          AccessDecision.stepUpRequired,
        );
        expect(
          decide(
            harness.platformUser({
              role,
            }, mfaAge: backofficeMfaMaxAge + const Duration(minutes: 1)),
          ),
          AccessDecision.stepUpRequired,
        );
      });
    }

    test('a tenant role is denied, even with a recent second factor', () {
      expect(decide(harness.tenantUser()), AccessDecision.denied);
    });

    test('an anonymous visitor must sign in', () {
      expect(decide(UserSession.anonymous()), AccessDecision.signInRequired);
    });

    test('the menu entry stays reachable before the step-up', () {
      final session = harness.platformUser({
        PlatformRole.support,
      }, mfaAge: null);
      expect(
        backofficeManifest.access.reachableBy(session, now: harness.now),
        isTrue,
      );
      expect(
        backofficeManifest.access.reachableBy(
          harness.tenantUser(),
          now: harness.now,
        ),
        isFalse,
      );
    });
  });

  group('action rules', () {
    bool canRead(PlatformRole role) => BackofficeAccess.operationsRead.allows(
      harness.platformUser({role}),
      now: harness.now,
    );
    bool canWrite(PlatformRole role) => BackofficeAccess.operationsWrite.allows(
      harness.platformUser({role}),
      now: harness.now,
    );

    test('superAdmin and support read and act', () {
      for (final role in [PlatformRole.superAdmin, PlatformRole.support]) {
        expect(canRead(role), isTrue, reason: role.name);
        expect(canWrite(role), isTrue, reason: role.name);
      }
    });

    test('readOnly reads but does not act', () {
      expect(canRead(PlatformRole.readOnly), isTrue);
      expect(canWrite(PlatformRole.readOnly), isFalse);
    });

    test('finance neither reads operations nor acts', () {
      expect(canRead(PlatformRole.finance), isFalse);
      expect(canWrite(PlatformRole.finance), isFalse);
    });
  });
}
