import 'package:shell_core/shell_core.dart';

/// Id of the microfrontend and first segment of its routes.
const MicrofrontendId webhooksId = MicrofrontendId('webhooks');

/// Menu label. The shell draws it before the microfrontend loads, so it
/// travels with the manifest instead of the deferred ARB files.
const MenuLabel webhooksMenuLabel = MenuLabel({
  'es': 'Webhooks',
  'en': 'Webhooks',
});

/// Routes of the webhooks microfrontend. The manifest and the screens build
/// every location from here.
abstract final class WebhooksPaths {
  /// The endpoints, root of the microfrontend.
  static const String list = '/webhooks';

  /// Name of the endpoint id path parameter.
  static const String idParam = 'id';

  /// Segment of one endpoint, child of [list].
  static const String idSegment = ':$idParam';

  /// Detail of the endpoint [id].
  static String detail(String id) => '$list/$id';
}
