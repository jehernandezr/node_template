import 'package:shell_core/shell_core.dart';

/// Id of the microfrontend and first segment of its routes.
const MicrofrontendId organizationId = MicrofrontendId('organization');

/// Menu label. The shell draws it before the microfrontend loads, so it
/// travels with the manifest instead of the deferred ARB files.
const MenuLabel organizationMenuLabel = MenuLabel({
  'es': 'Organización',
  'en': 'Organization',
});

/// Artificial latency of the demo repository.
const Duration organizationDemoDelay = Duration(milliseconds: 300);

/// Page size of the listings; the repository walks every page.
const int organizationPageSize = 100;

/// Most pages a listing reads, so a broken cursor cannot loop forever.
const int organizationMaxPages = 50;

/// Routes of the organization microfrontend. The manifest and the screens
/// build every location from here.
abstract final class OrganizationPaths {
  /// The members, root of the microfrontend.
  static const String members = '/organization';

  /// Segment of the invitations, child of [members].
  static const String invitationsSegment = 'invitations';

  /// Segment of the groups and roles, child of [members].
  static const String accessSegment = 'access';

  /// Segment of the service accounts and their keys, child of [members].
  static const String serviceAccountsSegment = 'service-accounts';

  /// Segment of what the customers may do, child of [members].
  static const String customerAccessSegment = 'customer-access';

  /// Segment of the settings, child of [members].
  static const String settingsSegment = 'settings';

  /// The pending invitations.
  static const String invitations = '$members/$invitationsSegment';

  /// The groups and roles.
  static const String access = '$members/$accessSegment';

  /// The service accounts and their API keys.
  static const String serviceAccounts = '$members/$serviceAccountsSegment';

  /// The customer permissions, rule sets and groups.
  static const String customerAccess = '$members/$customerAccessSegment';

  /// The organization settings.
  static const String settings = '$members/$settingsSegment';
}
