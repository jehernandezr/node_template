/// Microfrontend `backoffice`: manifest consumed by the web shell.
///
/// This file is eager. It imports only `shell_core`, the access rules of
/// `src/shared/constants` and, deferred, the screens library. Data, screens
/// and localizations (`src/{data,screens,l10n}`) are reachable only through
/// that library, so customers never download them.
library;

import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';

import 'src/screens/screens.dart' deferred as screens;
import 'src/shared/constants/backoffice_access.dart';
import 'src/shared/constants/backoffice_paths.dart';

const List<MenuEntry> _menu = [
  MenuEntry(
    label: backofficeMenuLabel,
    path: BackofficePaths.root,
    order: 90,
    icon: Icons.admin_panel_settings_outlined,
    selectedIcon: Icons.admin_panel_settings,
  ),
];

/// Manifest of the demo shell. Routes live under `/backoffice`, with the demo
/// tenant detail at `/backoffice/tenants/:id`.
///
/// Any platform role enters with a recent second factor; without one the shell
/// sends the user to its step-up page. Sagas, dead-letter queues, jobs and
/// flags are not for `finance`; their actions are only for `superAdmin` and
/// `support`.
final MicrofrontendManifest backofficeManifest = MicrofrontendManifest(
  id: backofficeId,
  platforms: {AppPlatform.web},
  access: BackofficeAccess.microfrontend,
  modes: const {ShellMode.demo},
  menu: _menu,
  screens: _BackofficeRoutes.of(live: false),
);

/// Manifest of the live shell: the same screens over the backoffice API, with
/// each company's console at `/backoffice/tenants/:id`.
final MicrofrontendManifest backofficeLiveManifest = MicrofrontendManifest(
  id: backofficeId,
  platforms: {AppPlatform.web},
  access: BackofficeAccess.microfrontend,
  modes: const {ShellMode.live},
  menu: _menu,
  screens: _BackofficeRoutes.of(live: true),
);

abstract final class _BackofficeRoutes {
  static List<ScreenRoute> of({required bool live}) => [
    ScreenRoute.deferred(
      BackofficePaths.root,
      library: screens.loadLibrary,
      build: (scope, params) => screens.BackofficeScreens.overview(scope),
      routes: [
        ScreenRoute.deferred(
          BackofficePaths.tenantsSegment,
          library: screens.loadLibrary,
          build: (scope, params) => screens.BackofficeScreens.tenants(scope),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.idParam}',
              library: screens.loadLibrary,
              build: (scope, params) {
                final id = params.require(BackofficePaths.idParam);
                return live
                    ? screens.BackofficeScreens.company(scope, id)
                    : screens.BackofficeScreens.tenantDetail(scope, id);
              },
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.sagasSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) => screens.BackofficeScreens.sagas(scope),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.idParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.sagaDetail(
                scope,
                params.require(BackofficePaths.idParam),
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.dlqSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) => screens.BackofficeScreens.dlq(scope),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.queueParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.dlq(
                scope,
                queue: params[BackofficePaths.queueParam],
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.jobsSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) => screens.BackofficeScreens.jobs(scope),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.serviceParam}/:${BackofficePaths.jobParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.jobs(
                scope,
                service: params[BackofficePaths.serviceParam],
                job: params[BackofficePaths.jobParam],
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.longJobsSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) => screens.BackofficeScreens.longJobs(scope),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.serviceParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.longJobs(
                scope,
                service: params[BackofficePaths.serviceParam],
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.flagsSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) => screens.BackofficeScreens.flags(scope),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.serviceParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.flags(
                scope,
                service: params[BackofficePaths.serviceParam],
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.agreementsSegment,
          library: screens.loadLibrary,
          build: (scope, params) => screens.BackofficeScreens.agreements(scope),
        ),
        ScreenRoute.deferred(
          BackofficePaths.reconciliationSegment,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.BackofficeScreens.reconciliation(scope),
        ),
      ],
    ),
  ];
}
