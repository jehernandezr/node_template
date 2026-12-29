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

/// Manifest of the demo shell. Routes live under `/backoffice`.
///
/// Any platform role enters with a recent second factor; without one the shell
/// sends the user to its step-up page. Sagas and dead-letter queues are not
/// for `finance`; their actions are only for `superAdmin` and `support`.
final MicrofrontendManifest backofficeManifest = MicrofrontendManifest(
  id: backofficeId,
  platforms: {AppPlatform.web},
  access: BackofficeAccess.microfrontend,
  modes: const {ShellMode.demo},
  menu: _menu,
  screens: [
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
              build: (scope, params) => screens.BackofficeScreens.tenantDetail(
                scope,
                params.require(BackofficePaths.idParam),
              ),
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
  ],
);

/// Manifest of the live shell: the screens the backoffice API serves, the
/// company list at `/backoffice` and `/backoffice/tenants`, and each company's
/// console at `/backoffice/tenants/:id`, the scheduled jobs of every
/// service at `/backoffice/jobs`, the long jobs of each service at
/// `/backoffice/long-jobs`, the feature flags of each service at
/// `/backoffice/flags`, the agreements at `/backoffice/agreements`, the
/// reconciliation exceptions at `/backoffice/reconciliation` and the
/// unfinished sagas of the region at `/backoffice/sagas` and the dead-letter
/// queues at `/backoffice/dlq`. The overview stays in the demo shell until
/// the API publishes it.
final MicrofrontendManifest backofficeLiveManifest = MicrofrontendManifest(
  id: backofficeId,
  platforms: {AppPlatform.web},
  access: BackofficeAccess.microfrontend,
  modes: const {ShellMode.live},
  menu: _menu,
  screens: [
    ScreenRoute.deferred(
      BackofficePaths.root,
      library: screens.loadLibrary,
      build: (scope, params) => screens.BackofficeScreens.liveTenants(scope),
      routes: [
        ScreenRoute.deferred(
          BackofficePaths.tenantsSegment,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.BackofficeScreens.liveTenants(scope),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.idParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.company(
                scope,
                params.require(BackofficePaths.idParam),
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.sagasSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.BackofficeScreens.sagas(scope, live: true),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.idParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.sagaDetail(
                scope,
                params.require(BackofficePaths.idParam),
                live: true,
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.dlqSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.BackofficeScreens.dlq(scope, live: true),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.queueParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.dlq(
                scope,
                queue: params[BackofficePaths.queueParam],
                live: true,
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.jobsSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.BackofficeScreens.jobs(scope, live: true),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.serviceParam}/:${BackofficePaths.jobParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.jobs(
                scope,
                service: params[BackofficePaths.serviceParam],
                job: params[BackofficePaths.jobParam],
                live: true,
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.longJobsSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.BackofficeScreens.longJobs(scope, live: true),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.serviceParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.longJobs(
                scope,
                service: params[BackofficePaths.serviceParam],
                live: true,
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.flagsSegment,
          access: BackofficeAccess.operationsRead,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.BackofficeScreens.flags(scope, live: true),
          routes: [
            ScreenRoute.deferred(
              ':${BackofficePaths.serviceParam}',
              library: screens.loadLibrary,
              build: (scope, params) => screens.BackofficeScreens.flags(
                scope,
                service: params[BackofficePaths.serviceParam],
                live: true,
              ),
            ),
          ],
        ),
        ScreenRoute.deferred(
          BackofficePaths.agreementsSegment,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.BackofficeScreens.agreements(scope, live: true),
        ),
        ScreenRoute.deferred(
          BackofficePaths.reconciliationSegment,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.BackofficeScreens.reconciliation(scope, live: true),
        ),
      ],
    ),
  ],
);
