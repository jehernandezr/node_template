import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mf_organization/mf_organization.dart';
import 'package:mf_organization/src/l10n/generated/organization_localizations.dart';
import 'package:mf_organization/src/shared/constants/organization_access.dart';
import 'package:mf_organization/src/shared/constants/organization_paths.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';

/// Harness of the organization screens, in Spanish by default.
final class OrganizationTestApp {
  /// Texts in Spanish, to find widgets by their text.
  static OrganizationLocalizations get es =>
      lookupOrganizationLocalizations(const Locale('es'));

  /// Texts in English.
  static OrganizationLocalizations get en =>
      lookupOrganizationLocalizations(const Locale('en'));

  /// Session with every organization permission and no recent second factor.
  static UserSession admin() => SessionBuilder().withPermissions([
    Permission.identityMembersRead,
    Permission.identityMembersManage,
    Permission.identityInvitationsManage,
    Permission.identityServiceAccountsManage,
    Permission.identityTenantManage,
    Permission.identityCustomersRead,
    Permission.identityCustomerAccessManage,
  ]).build();

  /// Scope of one identity in demo mode. Each call is a new identity.
  static MicrofrontendScope newScope() => TestScope().scope;

  /// The manifest routes from [location] over [scope].
  static Widget routed(
    MicrofrontendScope scope, {
    String location = OrganizationPaths.members,
    UserSession? session,
  }) => TestApp(session: session ?? admin()).wrapRouter(
    GoRouter(
      initialLocation: location,
      routes: organizationManifest.buildRoutes(
        DeferredLibraryLoader().page,
        () => scope,
      ),
    ),
  );

  /// Pumps [screen] alone, without the router, with the texts of the
  /// microfrontend installed around it, for [session] ([admin] by default).
  static Future<void> pumpScreen(
    WidgetTester tester,
    Widget screen, {
    UserSession? session,
    Locale locale = const Locale('es'),
  }) => tester.pumpWidget(
    TestApp(locale: locale, session: session ?? admin()).wrap(
      DeferredLocalizations(
        delegates: const [OrganizationLocalizations.delegate],
        child: screen,
      ),
    ),
  );

  /// Gate for controller tests that answers [answer] and counts in [calls].
  static StepUpGate stepUp({bool answer = true, List<int>? calls}) =>
      StepUpGate(
        rule: OrganizationAccess.stepUp,
        session: ValueNotifier(admin()),
        clock: FakeClock().now,
        request: () async {
          calls?.add(1);
          return answer;
        },
      );
}
