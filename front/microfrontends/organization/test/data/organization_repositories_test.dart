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

    test('a malformed email never reaches the transport', () async {
      await expectLater(
        repository.invite('not-an-email', const []),
        throwsA(isA<ContractViolationException>()),
      );
      expect(transport.requests, isEmpty);
    });
  });

  group(FakeOrganizationRepository, () {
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
  });
}
