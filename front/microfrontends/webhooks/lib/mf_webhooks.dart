/// Microfrontend `webhooks`: manifest consumed by the web and mobile shells.
///
/// This file imports nothing from `data/`, `screens/` or `l10n/` except
/// through the deferred import, so those load on demand.
library;

import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';

import 'src/screens/screens.dart' deferred as screens;
import 'src/shared/constants/webhooks_access.dart';
import 'src/shared/constants/webhooks_paths.dart';

/// Manifest registered by the shells. Routes live under `/webhooks`.
///
/// Data is not created here: the deferred screens get it from the scope of
/// the current identity. It serves demo and live shells: in live mode the
/// data comes from the webhooks API.
final MicrofrontendManifest webhooksManifest = MicrofrontendManifest(
  id: webhooksId,
  platforms: {AppPlatform.web, AppPlatform.mobile},
  access: WebhooksAccess.manage,
  menu: const [
    MenuEntry(
      label: webhooksMenuLabel,
      path: WebhooksPaths.list,
      order: 80,
      icon: Icons.webhook_outlined,
      selectedIcon: Icons.webhook,
    ),
  ],
  screens: [
    ScreenRoute.deferred(
      WebhooksPaths.list,
      library: screens.loadLibrary,
      build: (scope, params) => screens.WebhooksScreens.list(scope),
      routes: [
        ScreenRoute.deferred(
          WebhooksPaths.idSegment,
          library: screens.loadLibrary,
          build: (scope, params) => screens.WebhooksScreens.detail(
            scope,
            endpointId: params.require(WebhooksPaths.idParam),
          ),
        ),
      ],
    ),
  ],
);
