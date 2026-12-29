/// Entry points of the organization screens, used by the manifest.
///
/// This file is imported as `deferred`, so the repository, the sample data
/// and the texts travel with the screens.
library;

import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';

import '../data/organization_data.dart';
import '../data/organization_repository.dart';
import '../l10n/generated/organization_localizations.dart';
import 'access_screen.dart';
import 'customer_access_screen.dart';
import 'invitations_screen.dart';
import 'members_screen.dart';
import 'service_accounts_screen.dart';
import 'settings_screen.dart';

/// Builds each organization screen for a [MicrofrontendScope]. The
/// repository is the scope's, so every identity has its own and releases it
/// on close.
abstract final class OrganizationScreens {
  /// Route `/organization`.
  static Widget members(MicrofrontendScope scope) => _withTexts(
    MembersScreen(
      repository: _repository(scope),
      requestStepUp: scope.services.requestStepUp,
    ),
  );

  /// Route `/organization/invitations`.
  static Widget invitations(MicrofrontendScope scope) => _withTexts(
    InvitationsScreen(
      repository: _repository(scope),
      requestStepUp: scope.services.requestStepUp,
    ),
  );

  /// Route `/organization/access`.
  static Widget access(MicrofrontendScope scope) => _withTexts(
    AccessScreen(
      repository: _repository(scope),
      requestStepUp: scope.services.requestStepUp,
    ),
  );

  /// Route `/organization/customer-access`.
  static Widget customerAccess(MicrofrontendScope scope) =>
      _withTexts(CustomerAccessScreen(repository: _repository(scope)));

  /// Route `/organization/service-accounts`.
  static Widget serviceAccounts(MicrofrontendScope scope) => _withTexts(
    ServiceAccountsScreen(
      repository: _repository(scope),
      requestStepUp: scope.services.requestStepUp,
    ),
  );

  /// Route `/organization/settings`.
  static Widget settings(MicrofrontendScope scope) =>
      _withTexts(SettingsScreen(repository: _repository(scope)));

  static OrganizationRepository _repository(MicrofrontendScope scope) =>
      scope.repository(OrganizationData.repository);

  /// The delegates load with the deferred screens, not with the shell.
  static Widget _withTexts(Widget child) => DeferredLocalizations(
    delegates: const [OrganizationLocalizations.delegate],
    child: child,
  );
}
