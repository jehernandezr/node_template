import 'package:contracts/contracts.dart'
    show ApiKeyEnvironment, ApiKeyStatus, InvitationStatus, Permission;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_organization/src/data/fake_organization_repository.dart';
import 'package:mf_organization/src/screens/access_controller.dart';
import 'package:mf_organization/src/screens/customer_access_controller.dart';
import 'package:mf_organization/src/screens/invitations_controller.dart';
import 'package:mf_organization/src/screens/members_controller.dart';
import 'package:mf_organization/src/screens/service_accounts_controller.dart';
import 'package:mf_organization/src/screens/settings_controller.dart';
import 'package:mf_organization/src/shared/enums/organization_operation.dart';
import 'package:shell_core/shell_core.dart';
import 'package:test_utils/test_utils.dart';
import 'package:ui/ui.dart';

import '../utils/organization_test_app.dart';

void main() {
  group(CustomerAccessController, () {
    test('gives a group exactly the chosen rule sets', () async {
      final repository = FakeOrganizationRepository();
      final controller = CustomerAccessController(repository);
      addTearDown(controller.dispose);
      await controller.start();
      await controller.saveRuleSet(null, 'Lectores', ['orders:read']);
      await pumpEventQueue();
      var catalog = controller.catalog.valueOrNull!;
      final group = catalog.groups.single;
      final readers = catalog.ruleSets.firstWhere((r) => r.name == 'Lectores');

      final result = await controller.setGroupRuleSets(catalog, group, [
        readers.id,
      ]);
      await pumpEventQueue();

      expect(result, isA<ActionSucceeded<void>>());
      catalog = controller.catalog.valueOrNull!;
      expect(catalog.ruleSetNamesOf(group.id), ['Lectores']);
    });
  });

  group(MembersController, () {
    test('loads the members with the names of their groups', () async {
      final controller = MembersController(
        FakeOrganizationRepository(),
        stepUp: OrganizationTestApp.stepUp(),
      );
      addTearDown(controller.dispose);

      await controller.start();

      final members = controller.members.valueOrNull!;
      expect(members.items, hasLength(3));
      expect(members.groupNames(members.items[1].groupIds), [
        'Administradores',
        'Miembros',
      ]);
    });

    test('a failed load is an error and a later start recovers', () async {
      final behavior = DemoBehavior()
        ..failNext(
          const FakeFailure(),
          operation: OrganizationOperation.listGroups,
        );
      final controller = MembersController(
        FakeOrganizationRepository(behavior: behavior),
        stepUp: OrganizationTestApp.stepUp(),
      );
      addTearDown(controller.dispose);

      await controller.start();
      expect(controller.members, isA<AsyncError<Object?>>());

      await controller.start();
      expect(controller.members.valueOrNull, isNotNull);
    });

    test('changes groups and removes members after a step-up', () async {
      final calls = <int>[];
      final controller = MembersController(
        FakeOrganizationRepository(),
        stepUp: OrganizationTestApp.stepUp(calls: calls),
      );
      addTearDown(controller.dispose);
      await controller.start();
      final members = controller.members.valueOrNull!.items;

      await controller.setGroups(members[1], const []);
      await controller.remove(members[2]);
      await pumpEventQueue();

      expect(calls, hasLength(2));
      final now = controller.members.valueOrNull!.items;
      expect(now, hasLength(2));
      expect(now[1].groupIds, isEmpty);
    });

    test('a declined step-up changes nothing', () async {
      final controller = MembersController(
        FakeOrganizationRepository(),
        stepUp: OrganizationTestApp.stepUp(answer: false),
      );
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.remove(
        controller.members.valueOrNull!.items.first,
      );
      await pumpEventQueue();

      expect(result, isA<ActionSkipped<void>>());
      expect(controller.members.valueOrNull!.items, hasLength(3));
    });
  });

  group(InvitationsController, () {
    test('invites after a step-up and revokes without one', () async {
      final calls = <int>[];
      final controller = InvitationsController(
        FakeOrganizationRepository(),
        stepUp: OrganizationTestApp.stepUp(calls: calls),
      );
      addTearDown(controller.dispose);
      await controller.start();

      await controller.invite('nueva@ejemplo.com', const []);
      await pumpEventQueue();
      final pending = controller.invitations.valueOrNull!.items.last;
      await controller.revoke(pending);
      await pumpEventQueue();

      expect(calls, hasLength(1));
      final invitations = controller.invitations.valueOrNull!.items;
      expect(invitations.first.email, 'nueva@ejemplo.com');
      expect(invitations.last.status, InvitationStatus.revoked);
    });
  });

  group(SettingsController, () {
    test('renames the organization and reloads it', () async {
      final controller = SettingsController(FakeOrganizationRepository());
      addTearDown(controller.dispose);
      await controller.start();

      final result = await controller.rename('Acme');
      await pumpEventQueue();

      expect(result, isA<ActionSucceeded<void>>());
      expect(controller.tenant.valueOrNull?.name, 'Acme');
    });
  });

  group(AccessController, () {
    test(
      'edits groups and roles, asking a step-up only where the API does',
      () async {
        final calls = <int>[];
        final controller = AccessController(
          FakeOrganizationRepository(),
          stepUp: OrganizationTestApp.stepUp(calls: calls),
        );
        addTearDown(controller.dispose);
        await controller.start();

        await controller.createGroup('Ventas');
        await pumpEventQueue();
        final sales = controller.catalog.valueOrNull!.groups.last;
        await controller.setGroupRoles(sales, [
          FakeOrganizationRepository.sampleRoleIds[2],
        ]);
        await controller.createRole('Lector', ['tasks:read']);
        await pumpEventQueue();
        final reader = controller.catalog.valueOrNull!.roles.last;
        await controller.updateRole(reader, 'Lector', const []);
        await controller.deleteRole(reader);
        await controller.deleteGroup(sales);
        await pumpEventQueue();

        expect(calls, hasLength(3));
        final catalog = controller.catalog.valueOrNull!;
        expect(catalog.groups, hasLength(3));
        expect(catalog.roles, hasLength(3));
      },
    );

    test('names the roles of each group', () async {
      final controller = AccessController(
        FakeOrganizationRepository(),
        stepUp: OrganizationTestApp.stepUp(),
      );
      addTearDown(controller.dispose);
      await controller.start();

      final catalog = controller.catalog.valueOrNull!;
      expect(catalog.roleNames(catalog.groups[1].roleIds), ['Administrador']);
    });
  });

  group(ServiceAccountsController, () {
    test('loads every account with its keys', () async {
      final controller = ServiceAccountsController(
        FakeOrganizationRepository(),
        stepUp: OrganizationTestApp.stepUp(),
      );
      addTearDown(controller.dispose);

      await controller.start();

      final [(:account, :keys)] = controller.accounts.valueOrNull!;
      expect(account.name, 'Integración ERP');
      expect(keys.single.environment, ApiKeyEnvironment.live);
    });

    test('every change but a deletion asks for a step-up', () async {
      final calls = <int>[];
      final controller = ServiceAccountsController(
        FakeOrganizationRepository(),
        stepUp: OrganizationTestApp.stepUp(calls: calls),
      );
      addTearDown(controller.dispose);
      await controller.start();

      await controller.createAccount('Reportes', [Permission.reportsRead]);
      await pumpEventQueue();
      final reports = controller.accounts.valueOrNull!.last.account;
      await controller.updateAccount(reports, 'Informes', const []);
      final created = await controller.createKey(
        reports,
        ApiKeyEnvironment.test,
      );
      await pumpEventQueue();
      final key = controller.accounts.valueOrNull!.last.keys.single;
      final rotated = await controller.rotateKey(key);
      await controller.revokeKey(key);
      await pumpEventQueue();
      final keys = controller.accounts.valueOrNull!.last.keys;
      await controller.deleteAccount(reports);
      await pumpEventQueue();

      expect(calls, hasLength(5));
      expect((created as ActionSucceeded).value.secret, isNotEmpty);
      expect(rotated, isA<ActionSucceeded<Object?>>());
      expect(keys.map((k) => k.status), [
        ApiKeyStatus.revoked,
        ApiKeyStatus.active,
      ]);
      expect(controller.accounts.valueOrNull, hasLength(1));
    });

    test('a refused step-up changes nothing', () async {
      final controller = ServiceAccountsController(
        FakeOrganizationRepository(),
        stepUp: OrganizationTestApp.stepUp(answer: false),
      );
      addTearDown(controller.dispose);
      await controller.start();
      final account = controller.accounts.valueOrNull!.single.account;

      final result = await controller.createKey(
        account,
        ApiKeyEnvironment.live,
      );

      expect(result, isA<ActionSkipped<Object?>>());
      expect(controller.accounts.valueOrNull!.single.keys, hasLength(1));
    });
  });
}
