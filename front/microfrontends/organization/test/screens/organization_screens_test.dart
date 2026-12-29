import 'package:material_ui/material_ui.dart' show Key, Locale, ValueKey;
import 'package:flutter_test/flutter_test.dart';
import 'package:i18n/i18n.dart';
import 'package:mf_organization/src/data/fake_organization_repository.dart';
import 'package:mf_organization/src/screens/screens.dart';
import 'package:mf_organization/src/shared/constants/organization_paths.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/organization_test_app.dart';

final _es = OrganizationTestApp.es;

Future<AppLocalizations> _shared() =>
    AppLocalizations.delegate.load(const Locale('es'));

void main() {
  group(MembersScreen, () {
    testWidgets('shows the members with their groups and the links', (
      tester,
    ) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
      );
      expect(find.byType(LoadingView), findsOneWidget);
      await tester.pumpAndSettle();
      expect(find.text('Luis Gómez'), findsOneWidget);
      expect(
        find.text(_es.groupsLine('Administradores, Miembros')),
        findsOneWidget,
      );
      expect(find.text(_es.invitationsTitle), findsOneWidget);
      expect(find.text(_es.settingsTitle), findsOneWidget);
    });

    testWidgets('a reader sees no actions or links', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
        session: SessionBuilder().withPermissions([
          Permission.identityMembersRead,
        ]).build(),
      );
      await tester.pumpAndSettle();
      expect(find.byTooltip(_es.memberRemove), findsNothing);
      expect(find.text(_es.invitationsTitle), findsNothing);
    });

    testWidgets('removing a member asks for a step-up and a confirmation', (
      tester,
    ) async {
      var stepUps = 0;
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async {
            stepUps++;
            return true;
          },
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(_es.memberRemove).last);
      await tester.pumpAndSettle();
      expect(find.text(_es.memberRemoveMessage('Marta Ruiz')), findsOneWidget);
      await tester.tap(find.widgetWithText(AppButton, _es.memberRemove));
      await tester.pumpAndSettle();
      expect(stepUps, 1);
      expect(find.text('Marta Ruiz'), findsNothing);
      expect(find.text(_es.memberRemoved), findsOneWidget);
    });

    testWidgets('changes the groups of a member', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(_es.memberEditGroups).last);
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(ValueKey(FakeOrganizationRepository.sampleGroupIds[1])),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(AppButton, _es.memberEditGroups));
      await tester.pumpAndSettle();
      expect(
        find.text(_es.groupsLine('Administradores, Miembros')),
        findsNWidgets(2),
      );
    });

    testWidgets('meets the accessibility guidelines', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        MembersScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
      );
      await tester.pumpAndSettle();
      await expectAccessible(tester);
    });
  });

  group(InvitationsScreen, () {
    testWidgets('invites an email into a group after a step-up', (
      tester,
    ) async {
      var stepUps = 0;
      await OrganizationTestApp.pumpScreen(
        tester,
        InvitationsScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async {
            stepUps++;
            return true;
          },
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('nuevo@ejemplo.com'), findsOneWidget);
      await tester.tap(find.widgetWithText(AppButton, _es.invite));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('invitation-email')),
        'otra@ejemplo.com',
      );
      await tester.tap(
        find.byKey(ValueKey(FakeOrganizationRepository.sampleGroupIds[2])),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(AppButton, _es.invite).last);
      await tester.pumpAndSettle();
      expect(stepUps, 1);
      expect(find.text('otra@ejemplo.com'), findsOneWidget);
      expect(find.text(_es.invitationSent), findsOneWidget);
    });

    testWidgets('revokes a pending invitation', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        InvitationsScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(_es.invitationRevoke));
      await tester.pumpAndSettle();
      expect(find.byTooltip(_es.invitationRevoke), findsNothing);
      expect(find.textContaining(_es.invitationRevokedStatus), findsOneWidget);
    });
  });

  group(AccessScreen, () {
    testWidgets('creates a role with its permissions after a step-up', (
      tester,
    ) async {
      var stepUps = 0;
      await OrganizationTestApp.pumpScreen(
        tester,
        AccessScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async {
            stepUps++;
            return true;
          },
        ),
        session: SessionBuilder().withPermissions([
          Permission.identityMembersRead,
          Permission.identityGroupsManage,
          Permission.identityRolesManage,
        ]).build(),
      );
      await tester.pumpAndSettle();
      expect(find.text(_es.rolesLine('Administrador')), findsOneWidget);
      await tester.scrollUntilVisible(find.text(_es.roleCreate), 100);
      await tester.ensureVisible(find.text(_es.roleCreate));
      await tester.pumpAndSettle();
      await tester.tap(find.text(_es.roleCreate));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('role-name')), 'Lector');
      await tester.tap(find.byKey(const ValueKey('tasks:read')));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(AppButton, _es.roleCreate).last);
      await tester.pumpAndSettle();
      expect(stepUps, 1);
      expect(find.text(_es.roleSaved), findsOneWidget);
      await tester.scrollUntilVisible(find.text('Lector'), 100);
      expect(find.text(_es.rolePermissions(1)), findsNWidgets(2));
    });

    testWidgets('creates a group without a step-up', (tester) async {
      var stepUps = 0;
      await OrganizationTestApp.pumpScreen(
        tester,
        AccessScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async {
            stepUps++;
            return true;
          },
        ),
        session: SessionBuilder().withPermissions([
          Permission.identityMembersRead,
          Permission.identityGroupsManage,
        ]).build(),
      );
      await tester.pumpAndSettle();
      expect(find.text(_es.roleCreate), findsNothing);
      await tester.tap(find.text(_es.groupCreate));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('item-name')), 'Ventas');
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(AppButton, _es.groupCreate).last);
      await tester.pumpAndSettle();
      expect(stepUps, 0);
      expect(find.text('Ventas'), findsOneWidget);
    });

    testWidgets('a reader sees groups and roles without actions', (
      tester,
    ) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        AccessScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
        session: SessionBuilder().withPermissions([
          Permission.identityMembersRead,
        ]).build(),
      );
      await tester.pumpAndSettle();
      expect(find.text('Propietarios'), findsOneWidget);
      expect(find.byTooltip(_es.groupRoles), findsNothing);
      expect(find.byTooltip(_es.roleEdit), findsNothing);
      await expectAccessible(tester);
    });
  });

  group(ServiceAccountsScreen, () {
    testWidgets('a new key shows its secret once after a step-up', (
      tester,
    ) async {
      var stepUps = 0;
      await OrganizationTestApp.pumpScreen(
        tester,
        ServiceAccountsScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async {
            stepUps++;
            return true;
          },
        ),
        session: SessionBuilder().withPermissions([
          Permission.identityServiceAccountsManage,
          Permission.identityApiKeysManage,
        ]).build(),
      );
      await tester.pumpAndSettle();
      expect(find.text('Integración ERP'), findsOneWidget);
      expect(find.text('DEMOLIVEAAAA'), findsOneWidget);

      await tester.tap(find.byTooltip(_es.keyCreateTest));
      await tester.pumpAndSettle();
      expect(stepUps, 1);
      expect(
        find.textContaining(FakeOrganizationRepository.sampleSecret),
        findsOneWidget,
      );
      await tester.tap(find.text(_es.keySecretDone));
      await tester.pumpAndSettle();
      expect(find.text('DEMOTESTBBBB'), findsOneWidget);

      await tester.tap(find.byTooltip(_es.keyRevoke).first);
      await tester.pumpAndSettle();
      expect(find.text(_es.keyRevoked), findsOneWidget);
      expect(find.text(_es.keyLine('live', 'revoked')), findsOneWidget);
    });

    testWidgets('creates an account with its permissions', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        ServiceAccountsScreen(
          repository: FakeOrganizationRepository(),
          requestStepUp: () async => true,
        ),
        session: SessionBuilder().withPermissions([
          Permission.identityServiceAccountsManage,
        ]).build(),
      );
      await tester.pumpAndSettle();
      expect(find.byTooltip(_es.keyCreateLive), findsNothing);
      await tester.tap(find.text(_es.accountCreate));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('account-name')), 'Informes');
      await tester.tap(find.byKey(const ValueKey('reports:read')));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(AppButton, _es.accountCreate).last);
      await tester.pumpAndSettle();
      expect(find.text(_es.accountSaved), findsOneWidget);
      expect(find.text('Informes'), findsOneWidget);
      await expectAccessible(tester);
    });
  });

  group(SettingsScreen, () {
    testWidgets('renames the organization', (tester) async {
      final shared = await _shared();
      await OrganizationTestApp.pumpScreen(
        tester,
        SettingsScreen(repository: FakeOrganizationRepository()),
      );
      await tester.pumpAndSettle();
      expect(find.text('Organización demo'), findsOneWidget);
      await tester.tap(find.text(_es.settingsRename));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('tenant-name')), 'Acme');
      await tester.pumpAndSettle();
      await tester.tap(find.text(shared.actionSave));
      await tester.pumpAndSettle();
      expect(find.text('Acme'), findsOneWidget);
      expect(find.text(_es.settingsRenamed), findsOneWidget);
    });
  });

  group(CustomerAccessScreen, () {
    testWidgets('shows the catalog and creates a group for every customer', (
      tester,
    ) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        CustomerAccessScreen(repository: FakeOrganizationRepository()),
      );
      await tester.pumpAndSettle();
      expect(find.text('orders:place'), findsOneWidget);
      expect(find.text('Compradores'), findsOneWidget);
      await tester.scrollUntilVisible(find.text('Clientes registrados'), 100);
      expect(find.text(_es.ruleSetsLine('Compradores')), findsOneWidget);

      await tester.ensureVisible(find.text(_es.customerGroupCreate));
      await tester.tap(find.text(_es.customerGroupCreate));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('customer-group-name')),
        'Mayoristas',
      );
      await tester.pumpAndSettle();
      await tester.tap(
        find.widgetWithText(AppButton, _es.customerGroupCreate).last,
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.text('Mayoristas'), 100);
      expect(find.text('Mayoristas'), findsOneWidget);
      expect(find.text(_es.customerGroupSaved), findsOneWidget);
    });

    testWidgets('a reader sees the catalog without actions', (tester) async {
      await OrganizationTestApp.pumpScreen(
        tester,
        CustomerAccessScreen(repository: FakeOrganizationRepository()),
        session: SessionBuilder().withPermissions([
          Permission.identityCustomersRead,
        ]).build(),
      );
      await tester.pumpAndSettle();
      expect(find.text('Compradores'), findsOneWidget);
      expect(find.text(_es.customerGroupCreate), findsNothing);
      expect(find.byTooltip(_es.customerRuleSetDelete), findsNothing);
      await expectAccessible(tester);
    });
  });

  testWidgets('the manifest routes reach every screen', (tester) async {
    final scope = OrganizationTestApp.newScope();
    addTearDown(scope.dispose);
    for (final location in [
      OrganizationPaths.members,
      OrganizationPaths.invitations,
      OrganizationPaths.access,
      OrganizationPaths.serviceAccounts,
      OrganizationPaths.settings,
      OrganizationPaths.customerAccess,
    ]) {
      await tester.pumpWidget(
        OrganizationTestApp.routed(scope, location: location),
      );
      for (var step = 0; step < 3; step++) {
        await tester.pump(organizationDemoDelay);
      }
      await tester.pumpAndSettle();
      expect(find.byType(ErrorView), findsNothing, reason: location);
    }
  });
}
