import 'dart:convert';

import 'package:api/api.dart';
import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_organization/src/data/api_organization_repository.dart';
import 'package:mf_organization/src/data/fake_organization_repository.dart';
import 'package:test_utils/test_utils.dart';

const _id = '0193f1c2-0000-7000-8000-000000000001';

void main() {
  group(ApiOrganizationRepository, () {
    late ScriptedTransport transport;
    late ApiOrganizationRepository repository;

    setUp(() {
      transport = ScriptedTransport();
      repository = ApiOrganizationRepository(
        client: ApiClient(
          transport: transport,
          baseUri: Uri.parse('https://api.example.com'),
          accessToken: () async => 'token',
        ),
      );
    });

    test('lists every page of the members', () async {
      Map<String, Object?> member(String name) => {
        'userId': _id,
        'email': '$name@example.com',
        'displayName': name,
        'groupIds': <String>[],
        'joinedAt': '2026-11-12T10:00:00.000Z',
      };
      transport
        ..json(200, {
          'items': [member('ana')],
          'nextCursor': 'c1',
        })
        ..json(200, {
          'items': [member('luis')],
          'nextCursor': null,
        });

      final members = await repository.listMembers();

      expect(members.map((m) => m.displayName), ['ana', 'luis']);
      expect(transport.requests.last.uri.queryParameters['after'], 'c1');
    });

    test('changes members, invitations and the name on their routes', () async {
      transport
        ..empty(204)
        ..empty(204)
        ..json(201, {
          'id': _id,
          'email': 'new@example.com',
          'groupIds': [_id],
          'status': 'pending',
          'expiresAt': '2026-12-12T10:00:00.000Z',
          'invitedBy': _id,
        })
        ..empty(204)
        ..json(200, {
          'id': _id,
          'slug': 'acme',
          'name': 'Acme 2',
          'region': 'co',
          'kind': 'organization',
          'status': 'active',
          'customerSignUp': 'closed',
          'customerGuests': 'closed',
          'customerGuestRetentionDays': null,
        });

      await repository.setMemberGroups(_id, [_id]);
      await repository.removeMember(_id);
      await repository.invite('new@example.com', [_id]);
      await repository.revokeInvitation(_id);
      await repository.renameTenant('Acme 2');

      expect(transport.requests.map((r) => '${r.method} ${r.uri.path}'), [
        'PUT /v1/tenant/members/$_id/groups',
        'DELETE /v1/tenant/members/$_id',
        'POST /v1/tenant/invitations',
        'DELETE /v1/tenant/invitations/$_id',
        'PATCH /v1/tenant',
      ]);
      expect(jsonDecode(transport.requests[2].body!), {
        'email': 'new@example.com',
        'groupIds': [_id],
      });
    });

    test('changes groups and roles on their routes', () async {
      Map<String, Object?> group() => {
        'id': _id,
        'name': 'Ventas',
        'system': false,
        'roleIds': <String>[],
        'memberCount': 0,
      };
      Map<String, Object?> role() => {
        'id': _id,
        'name': 'Lector',
        'systemRole': null,
        'permissions': ['tasks:read'],
      };
      transport
        ..json(201, group())
        ..json(200, group())
        ..empty(204)
        ..empty(204)
        ..json(201, role())
        ..json(200, role())
        ..empty(204);

      await repository.createGroup('Ventas');
      await repository.renameGroup(_id, 'Ventas');
      await repository.setGroupRoles(_id, [_id]);
      await repository.deleteGroup(_id);
      await repository.createRole('Lector', ['tasks:read']);
      await repository.updateRole(_id, 'Lector', ['tasks:read']);
      await repository.deleteRole(_id);

      expect(transport.requests.map((r) => '${r.method} ${r.uri.path}'), [
        'POST /v1/tenant/groups',
        'PATCH /v1/tenant/groups/$_id',
        'PUT /v1/tenant/groups/$_id/roles',
        'DELETE /v1/tenant/groups/$_id',
        'POST /v1/tenant/roles',
        'PATCH /v1/tenant/roles/$_id',
        'DELETE /v1/tenant/roles/$_id',
      ]);
    });

    test('changes the customer access on its routes', () async {
      Map<String, Object?> ruleSet() => {
        'id': _id,
        'name': 'Compradores',
        'permissions': ['orders:place'],
      };
      transport
        ..json(200, {'key': 'orders:place', 'description': 'Hacer pedidos'})
        ..empty(204)
        ..json(201, ruleSet())
        ..json(200, ruleSet())
        ..empty(204)
        ..json(201, {'id': _id, 'name': 'Todos', 'everyCustomer': true})
        ..empty(204)
        ..json(200, {
          'items': [
            {
              'id': _id,
              'subject': 'group',
              'subjectId': _id,
              'ruleSetId': _id,
              'createdAt': '2026-12-01T00:00:00.000Z',
            },
          ],
        })
        ..json(201, {
          'id': _id,
          'subject': 'group',
          'subjectId': _id,
          'ruleSetId': _id,
          'createdAt': '2026-12-01T00:00:00.000Z',
        })
        ..empty(204);

      await repository.defineCustomerPermission(
        'orders:place',
        'Hacer pedidos',
      );
      await repository.deleteCustomerPermission('orders:place');
      await repository.createCustomerRuleSet('Compradores', ['orders:place']);
      await repository.updateCustomerRuleSet(_id, 'Compradores', [
        'orders:place',
      ]);
      await repository.deleteCustomerRuleSet(_id);
      await repository.createCustomerGroup('Todos', everyCustomer: true);
      await repository.deleteCustomerGroup(_id);
      final grants = await repository.listGroupGrants(_id);
      await repository.grantRuleSet(_id, _id);
      await repository.revokeCustomerGrant(_id);

      expect(grants.single.ruleSetId, _id);
      expect(transport.requests.map((r) => '${r.method} ${r.uri.path}'), [
        'PUT /v1/customer-access/permissions/orders%3Aplace',
        'DELETE /v1/customer-access/permissions/orders%3Aplace',
        'POST /v1/customer-access/rule-sets',
        'PUT /v1/customer-access/rule-sets/$_id',
        'DELETE /v1/customer-access/rule-sets/$_id',
        'POST /v1/customer-access/groups',
        'DELETE /v1/customer-access/groups/$_id',
        'GET /v1/customer-access/grants',
        'POST /v1/customer-access/grants',
        'DELETE /v1/customer-access/grants/$_id',
      ]);
      expect(transport.requests[7].uri.queryParameters, {
        'subject': 'group',
        'subjectId': _id,
      });
      expect(jsonDecode(transport.requests[8].body as String), {
        'subject': 'group',
        'subjectId': _id,
        'ruleSetId': _id,
      });
    });

    test('changes service accounts and API keys on their routes', () async {
      Map<String, Object?> account() => {
        'id': _id,
        'name': 'ERP',
        'permissions': ['tasks:read'],
        'status': 'active',
        'pinnedApiVersion': null,
        'createdAt': '2026-11-12T10:00:00.000Z',
      };
      Map<String, Object?> key() => {
        'id': _id,
        'serviceAccountId': _id,
        'prefix': 'DEMOLIVEAAAA',
        'environment': 'live',
        'status': 'active',
        'expiresAt': null,
        'validUntil': null,
        'allowedCidrs': <String>[],
        'lastUsedAt': null,
        'createdAt': '2026-11-12T10:00:00.000Z',
      };
      transport
        ..json(200, {
          'items': [account()],
          'nextCursor': null,
        })
        ..json(200, {
          'items': [key()],
          'nextCursor': null,
        })
        ..json(201, account())
        ..json(200, account())
        ..json(201, {'apiKey': key(), 'secret': 'demo-value'})
        ..json(201, {'apiKey': key(), 'secret': 'demo-value'})
        ..empty(204)
        ..empty(204);

      final [listed] = await repository.listServiceAccounts();
      final [listedKey] = await repository.listApiKeys(_id);
      await repository.createServiceAccount('ERP', [Permission.tasksRead]);
      await repository.updateServiceAccount(_id, 'ERP', [Permission.tasksRead]);
      final created = await repository.createApiKey(
        _id,
        ApiKeyEnvironment.live,
      );
      await repository.rotateApiKey(_id);
      await repository.revokeApiKey(_id);
      await repository.deleteServiceAccount(_id);

      expect(listed.permissions, [Permission.tasksRead]);
      expect(listedKey.environment, ApiKeyEnvironment.live);
      expect(created.secret, 'demo-value');
      expect(transport.requests.map((r) => '${r.method} ${r.uri.path}'), [
        'GET /v1/tenant/service-accounts',
        'GET /v1/tenant/service-accounts/$_id/api-keys',
        'POST /v1/tenant/service-accounts',
        'PATCH /v1/tenant/service-accounts/$_id',
        'POST /v1/tenant/service-accounts/$_id/api-keys',
        'POST /v1/tenant/api-keys/$_id/rotate',
        'DELETE /v1/tenant/api-keys/$_id',
        'DELETE /v1/tenant/service-accounts/$_id',
      ]);
      expect(transport.requests[1].uri.queryParameters['limit'], '100');
      expect(jsonDecode(transport.requests[4].body!), {'environment': 'live'});
    });

    test('a malformed email never reaches the transport', () async {
      await expectLater(
        repository.invite('not-an-email', const []),
        throwsA(isA<ContractViolationException>()),
      );
      expect(transport.requests, isEmpty);
    });
  });

  group(FakeOrganizationRepository, () {
    test('keeps the customer access changes and refuses to drop a key in '
        'use', () async {
      final repository = FakeOrganizationRepository();
      final group = (await repository.listCustomerGroups()).single;
      final ruleSet = (await repository.listCustomerRuleSets()).single;

      await expectLater(
        repository.deleteCustomerPermission('orders:place'),
        throwsA(isA<ApiErrorException>()),
      );
      await repository.deleteCustomerPermission('invoices:read');
      await repository.deleteCustomerRuleSet(ruleSet.id);

      expect((await repository.listCustomerPermissions()).map((p) => p.key), [
        'orders:place',
        'orders:read',
      ]);
      expect(await repository.listGroupGrants(group.id), isEmpty);
    });

    test('keeps the changes to members and invitations', () async {
      final repository = FakeOrganizationRepository();
      final member = FakeOrganizationRepository.sampleMemberIds[1];

      await repository.setMemberGroups(member, const []);
      await repository.removeMember(
        FakeOrganizationRepository.sampleMemberIds[2],
      );
      await repository.invite('nueva@ejemplo.com', const []);
      await repository.revokeInvitation(
        FakeOrganizationRepository.sampleInvitationId,
      );

      final members = await repository.listMembers();
      final invitations = await repository.listInvitations();
      expect(members, hasLength(2));
      expect(members[1].groupIds, isEmpty);
      expect(invitations.first.email, 'nueva@ejemplo.com');
      expect(invitations.last.status, InvitationStatus.revoked);
    });

    test('rotating keeps the old key until revoked and deleting drops the '
        'keys', () async {
      final repository = FakeOrganizationRepository();
      const account = FakeOrganizationRepository.sampleServiceAccountId;

      final rotated = await repository.rotateApiKey(
        FakeOrganizationRepository.sampleApiKeyId,
      );
      await repository.revokeApiKey(FakeOrganizationRepository.sampleApiKeyId);
      final keys = await repository.listApiKeys(account);
      await repository.deleteServiceAccount(account);

      expect(rotated.secret, endsWith(FakeOrganizationRepository.sampleSecret));
      expect(keys.map((key) => key.status), [
        ApiKeyStatus.revoked,
        ApiKeyStatus.active,
      ]);
      expect(await repository.listServiceAccounts(), isEmpty);
      expect(await repository.listApiKeys(account), isEmpty);
    });
  });
}
