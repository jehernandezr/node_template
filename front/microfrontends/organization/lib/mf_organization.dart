/// Microfrontend `organization`: manifest consumed by the web and mobile
/// shells.
///
/// This file imports nothing from `data/`, `screens/` or `l10n/` except
/// through the deferred import, so those load on demand.
library;

import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';

import 'src/screens/screens.dart' deferred as screens;
import 'src/shared/constants/organization_access.dart';
import 'src/shared/constants/organization_paths.dart';

/// Manifest registered by the shells. Routes live under `/organization`.
///
/// Data is not created here: the deferred screens get it from the scope of
/// the current identity, in memory in demo mode and over the identity API in
/// live mode.
final MicrofrontendManifest organizationManifest = MicrofrontendManifest(
  id: organizationId,
  platforms: {AppPlatform.web, AppPlatform.mobile},
  access: OrganizationAccess.read,
  menu: const [
    MenuEntry(
      label: organizationMenuLabel,
      path: OrganizationPaths.members,
      order: 70,
      icon: Icons.groups_outlined,
      selectedIcon: Icons.groups,
    ),
  ],
  screens: [
    ScreenRoute.deferred(
      OrganizationPaths.members,
      library: screens.loadLibrary,
      build: (scope, params) => screens.OrganizationScreens.members(scope),
      routes: [
        ScreenRoute.deferred(
          OrganizationPaths.invitationsSegment,
          access: OrganizationAccess.invitations,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.OrganizationScreens.invitations(scope),
        ),
        ScreenRoute.deferred(
          OrganizationPaths.accessSegment,
          library: screens.loadLibrary,
          build: (scope, params) => screens.OrganizationScreens.access(scope),
        ),
        ScreenRoute.deferred(
          OrganizationPaths.customerAccessSegment,
          access: OrganizationAccess.customersRead,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.OrganizationScreens.customerAccess(scope),
        ),
        ScreenRoute.deferred(
          OrganizationPaths.serviceAccountsSegment,
          access: OrganizationAccess.serviceAccounts,
          library: screens.loadLibrary,
          build: (scope, params) =>
              screens.OrganizationScreens.serviceAccounts(scope),
        ),
        ScreenRoute.deferred(
          OrganizationPaths.settingsSegment,
          access: OrganizationAccess.settings,
          library: screens.loadLibrary,
          build: (scope, params) => screens.OrganizationScreens.settings(scope),
        ),
      ],
    ),
  ],
);
