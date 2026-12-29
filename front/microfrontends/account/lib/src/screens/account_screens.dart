/// Entry points of the account screens, used by the manifest.
///
/// This file is imported as `deferred`, so the repository, the sample data
/// and the account texts travel with the screens.
library;

import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';

import '../data/account_data.dart';
import '../l10n/generated/account_localizations.dart';
import 'account_overview_screen.dart';
import 'agreements_screen.dart';
import 'devices_screen.dart';
import 'security_screen.dart';
import 'sessions_screen.dart';

/// Builds each account screen for a [MicrofrontendScope]. The repository is
/// the scope's, so every identity has its own and releases it on close.
abstract final class AccountScreens {
  /// Route `/account`.
  static Widget overview(MicrofrontendScope scope) => _withAccountTexts(
    AccountOverviewScreen(
      repository: scope.repository(AccountData.repository),
      onSignOut: () => scope.services.signOut(),
      requestStepUp: scope.services.requestStepUp,
    ),
  );

  /// Route `/account/sessions`.
  static Widget sessions(MicrofrontendScope scope) => _withAccountTexts(
    SessionsScreen(
      repository: scope.repository(AccountData.repository),
      requestStepUp: scope.services.requestStepUp,
    ),
  );

  /// Route `/account/devices`.
  static Widget devices(MicrofrontendScope scope) => _withAccountTexts(
    DevicesScreen(
      repository: scope.repository(AccountData.repository),
      requestStepUp: scope.services.requestStepUp,
    ),
  );

  /// Route `/account/security`.
  static Widget security(MicrofrontendScope scope) => _withAccountTexts(
    SecurityScreen(
      repository: scope.repository(AccountData.repository),
      requestStepUp: scope.services.requestStepUp,
    ),
  );

  /// Route `/account/agreements`.
  static Widget agreements(MicrofrontendScope scope) => _withAccountTexts(
    AgreementsScreen(repository: scope.repository(AccountData.repository)),
  );

  /// The delegates load with the deferred screens, not with the shell.
  static Widget _withAccountTexts(Widget child) => DeferredLocalizations(
    delegates: const [AccountLocalizations.delegate],
    child: child,
  );
}
