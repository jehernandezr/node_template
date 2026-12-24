/// Entry points of the webhooks screens, used by the manifest.
///
/// This file is imported as `deferred`, so the repository, the sample data
/// and the texts travel with the screens.
library;

import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';

import '../data/webhooks_data.dart';
import '../data/webhooks_repository.dart';
import '../l10n/generated/webhooks_localizations.dart';
import 'endpoint_detail_screen.dart';
import 'endpoints_list_screen.dart';

/// Builds each webhooks screen for a [MicrofrontendScope]. The repository is
/// the scope's, so every identity has its own and releases it on close.
abstract final class WebhooksScreens {
  /// Route `/webhooks`.
  static Widget list(MicrofrontendScope scope) =>
      _withTexts(EndpointsListScreen(repository: _repository(scope)));

  /// Route `/webhooks/:id`.
  static Widget detail(
    MicrofrontendScope scope, {
    required String endpointId,
  }) => _withTexts(
    EndpointDetailScreen(
      repository: _repository(scope),
      endpointId: endpointId,
    ),
  );

  static WebhooksRepository _repository(MicrofrontendScope scope) =>
      scope.repository(WebhooksData.repository);

  /// The delegates load with the deferred screens, not with the shell.
  static Widget _withTexts(Widget child) => DeferredLocalizations(
    delegates: const [WebhooksLocalizations.delegate],
    child: child,
  );
}
