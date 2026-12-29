import 'package:contracts/contracts.dart';
import 'package:shell_core/shell_core.dart';

import '../shared/enums/organization_operation.dart';
import 'organization_repository.dart';

/// In-memory repository with a sample organization for the demo mode, which
/// serves every operation. Latency, programmed failures and the clock come
/// from [DemoBehavior].
final class FakeOrganizationRepository implements OrganizationRepository {
  /// Demo repository; without lists it holds the sample members, groups and
  /// invitations.
  FakeOrganizationRepository({
    DemoBehavior? behavior,
    List<MemberSummary>? members,
    List<InvitationSummary>? invitations,
  }) : _behavior = behavior ?? DemoBehavior(),
       _members = List.of(members ?? _sampleMembers()),
       _invitations = List.of(invitations ?? _sampleInvitations());

  /// Ids of the sample groups: owners, admins and members.
  static const List<String> sampleGroupIds = [
    '0193f1c2-0000-7000-8000-0000000000a1',
    '0193f1c2-0000-7000-8000-0000000000a2',
    '0193f1c2-0000-7000-8000-0000000000a3',
  ];

  /// Ids of the sample members: Ana, Luis and Marta.
  static const List<String> sampleMemberIds = [
    '0193f1c2-0000-7000-8000-0000000000b1',
    '0193f1c2-0000-7000-8000-0000000000b2',
    '0193f1c2-0000-7000-8000-0000000000b3',
  ];

  /// Id of the sample pending invitation.
  static const String sampleInvitationId =
      '0193f1c2-0000-7000-8000-0000000000c1';

  /// Id of the sample service account.
  static const String sampleServiceAccountId =
      '0193f1c2-0000-7000-8000-0000000000f1';

  /// Id of the sample live API key.
  static const String sampleApiKeyId = '0193f1c2-0000-7000-8000-0000000000f2';

  /// Ids of the sample roles: owner, admin and member, all system roles.
  static const List<String> sampleRoleIds = [
    '0193f1c2-0000-7000-8000-0000000000e1',
    '0193f1c2-0000-7000-8000-0000000000e2',
    '0193f1c2-0000-7000-8000-0000000000e3',
  ];

  static const List<GroupSummary> _sampleGroups = [
    GroupSummary(
      id: '0193f1c2-0000-7000-8000-0000000000a1',
      name: 'Propietarios',
      system: true,
      roleIds: ['0193f1c2-0000-7000-8000-0000000000e1'],
      memberCount: 1,
    ),
    GroupSummary(
      id: '0193f1c2-0000-7000-8000-0000000000a2',
      name: 'Administradores',
      system: true,
      roleIds: ['0193f1c2-0000-7000-8000-0000000000e2'],
      memberCount: 1,
    ),
    GroupSummary(
      id: '0193f1c2-0000-7000-8000-0000000000a3',
      name: 'Miembros',
      system: true,
      roleIds: ['0193f1c2-0000-7000-8000-0000000000e3'],
      memberCount: 2,
    ),
  ];

  static final List<RoleSummary> _sampleRoles = [
    RoleSummary(
      id: sampleRoleIds[0],
      name: 'Propietario',
      systemRole: TenantRole.owner,
      permissions: [for (final p in Permission.values) p.wireCode],
    ),
    RoleSummary(
      id: sampleRoleIds[1],
      name: 'Administrador',
      systemRole: TenantRole.admin,
      permissions: [
        Permission.identityMembersRead.wireCode,
        Permission.identityMembersManage.wireCode,
        Permission.identityInvitationsManage.wireCode,
      ],
    ),
    RoleSummary(
      id: sampleRoleIds[2],
      name: 'Miembro',
      systemRole: TenantRole.member,
      permissions: [Permission.tasksRead.wireCode],
    ),
  ];

  final DemoBehavior _behavior;
  final List<GroupSummary> _groups = List.of(_sampleGroups);
  final List<RoleSummary> _roles = List.of(_sampleRoles);
  final List<MemberSummary> _members;
  final List<InvitationSummary> _invitations;
  final List<ServiceAccountSummary> _accounts = [_sampleAccount];
  final List<ApiKeySummary> _keys = [_sampleKey];
  String _tenantName = 'Organización demo';
  final List<CustomerPermissionDefinition> _customerPermissions = List.of(
    _sampleCustomerPermissions,
  );
  final List<CustomerRuleSet> _ruleSets = [_sampleRuleSet];
  final List<CustomerGroup> _customerGroups = [_sampleCustomerGroup];
  late final List<CustomerGrant> _grants = [
    CustomerGrant(
      id: _nextId(0x300),
      subject: CustomerGrantSubject.group,
      subjectId: _sampleCustomerGroup.id,
      ruleSetId: _sampleRuleSet.id,
      createdAt: DateTime.utc(2026, 9, 1),
    ),
  ];
  int _customerSeed = 0x301;

  /// Whether the scope already released this repository.
  bool get isDisposed => _behavior.isDisposed;

  @override
  void dispose() => _behavior.dispose();

  Future<T> _respond<T>(
    T Function() compute,
    OrganizationOperation operation,
  ) => _behavior.respond(compute, operation: operation);

  @override
  Future<TenantSummary> loadTenant() => _respond(
    () => TenantSummary(
      id: '0193f1c2-0000-7000-8000-0000000000d1',
      slug: 'demo',
      name: _tenantName,
      region: 'co',
      kind: TenantKind.organization,
      status: TenantLifecycle.active,
      customerSignUp: CustomerSignUpMode.closed,
      customerGuests: CustomerGuestMode.closed,
      customerGuestRetentionDays: null,
    ),
    OrganizationOperation.loadTenant,
  );

  @override
  Future<void> renameTenant(String name) => _respond<void>(
    () => _tenantName = name,
    OrganizationOperation.renameTenant,
  );

  @override
  Future<List<MemberSummary>> listMembers() =>
      _respond(() => List.of(_members), OrganizationOperation.listMembers);

  @override
  Future<List<GroupSummary>> listGroups() =>
      _respond(() => List.of(_groups), OrganizationOperation.listGroups);

  @override
  Future<void> createGroup(String name) => _respond<void>(
    () => _groups.add(
      GroupSummary(
        id: _nextId(_groups.length),
        name: name,
        system: false,
        roleIds: const [],
        memberCount: 0,
      ),
    ),
    OrganizationOperation.createGroup,
  );

  @override
  Future<void> renameGroup(String groupId, String name) => _respond<void>(
    () => _replaceGroup(groupId, (group) => _group(group, name: name)),
    OrganizationOperation.renameGroup,
  );

  @override
  Future<void> deleteGroup(String groupId) => _respond<void>(
    () => _groups.removeWhere((group) => group.id == groupId),
    OrganizationOperation.deleteGroup,
  );

  @override
  Future<void> setGroupRoles(String groupId, List<String> roleIds) =>
      _respond<void>(
        () => _replaceGroup(
          groupId,
          (group) => _group(group, roleIds: List.of(roleIds)),
        ),
        OrganizationOperation.setGroupRoles,
      );

  @override
  Future<List<RoleSummary>> listRoles() =>
      _respond(() => List.of(_roles), OrganizationOperation.listRoles);

  @override
  Future<void> createRole(String name, List<String> permissions) =>
      _respond<void>(
        () => _roles.add(
          RoleSummary(
            id: _nextId(_roles.length + 0x40),
            name: name,
            systemRole: null,
            permissions: List.of(permissions),
          ),
        ),
        OrganizationOperation.createRole,
      );

  @override
  Future<void> updateRole(
    String roleId,
    String name,
    List<String> permissions,
  ) => _respond<void>(
    () => _replace<RoleSummary>(
      _roles,
      roleId,
      (role) => role.id == roleId,
      (role) => RoleSummary(
        id: roleId,
        name: name,
        systemRole: role.systemRole,
        permissions: List.of(permissions),
      ),
    ),
    OrganizationOperation.updateRole,
  );

  @override
  Future<void> deleteRole(String roleId) => _respond<void>(
    () => _roles.removeWhere((role) => role.id == roleId),
    OrganizationOperation.deleteRole,
  );

  void _replaceGroup(
    String groupId,
    GroupSummary Function(GroupSummary group) change,
  ) => _replace<GroupSummary>(
    _groups,
    groupId,
    (group) => group.id == groupId,
    change,
  );

  static GroupSummary _group(
    GroupSummary group, {
    String? name,
    List<String>? roleIds,
  }) => GroupSummary(
    id: group.id,
    name: name ?? group.name,
    system: group.system,
    roleIds: roleIds ?? group.roleIds,
    memberCount: group.memberCount,
  );

  static String _nextId(int seed) =>
      '0193f1c2-0000-7000-8002-${'$seed'.padLeft(12, '0')}';

  @override
  Future<List<ServiceAccountSummary>> listServiceAccounts() => _respond(
    () => List.of(_accounts),
    OrganizationOperation.listServiceAccounts,
  );

  @override
  Future<void> createServiceAccount(
    String name,
    List<Permission> permissions,
  ) => _respond<void>(
    () => _accounts.add(
      ServiceAccountSummary(
        id: _nextId(_accounts.length + 0xc0),
        name: name,
        permissions: List.of(permissions),
        status: ServiceAccountStatus.active,
        pinnedApiVersion: null,
        createdAt: _behavior.now(),
      ),
    ),
    OrganizationOperation.createServiceAccount,
  );

  @override
  Future<void> updateServiceAccount(
    String accountId,
    String name,
    List<Permission> permissions,
  ) => _respond<void>(
    () => _replace<ServiceAccountSummary>(
      _accounts,
      accountId,
      (account) => account.id == accountId,
      (account) => ServiceAccountSummary(
        id: account.id,
        name: name,
        permissions: List.of(permissions),
        status: account.status,
        pinnedApiVersion: account.pinnedApiVersion,
        createdAt: account.createdAt,
      ),
    ),
    OrganizationOperation.updateServiceAccount,
  );

  @override
  Future<void> deleteServiceAccount(String accountId) => _respond<void>(() {
    _accounts.removeWhere((account) => account.id == accountId);
    _keys.removeWhere((key) => key.serviceAccountId == accountId);
  }, OrganizationOperation.deleteServiceAccount);

  @override
  Future<List<ApiKeySummary>> listApiKeys(String accountId) => _respond(
    () => [
      for (final key in _keys)
        if (key.serviceAccountId == accountId) key,
    ],
    OrganizationOperation.listApiKeys,
  );

  @override
  Future<CreatedApiKey> createApiKey(
    String accountId,
    ApiKeyEnvironment environment,
  ) => _respond(
    () => _issueKey(accountId, environment),
    OrganizationOperation.createApiKey,
  );

  @override
  Future<CreatedApiKey> rotateApiKey(String apiKeyId) => _respond(() {
    final old = _replaceKey(apiKeyId, ApiKeyStatus.rotated);
    return _issueKey(old.serviceAccountId, old.environment);
  }, OrganizationOperation.rotateApiKey);

  @override
  Future<void> revokeApiKey(String apiKeyId) => _respond<void>(
    () => _replaceKey(apiKeyId, ApiKeyStatus.revoked),
    OrganizationOperation.revokeApiKey,
  );

  CreatedApiKey _issueKey(String accountId, ApiKeyEnvironment environment) {
    final key = ApiKeySummary(
      id: _nextId(_keys.length + 0xd0),
      serviceAccountId: accountId,
      prefix:
          'DEMO${environment.name.toUpperCase()}'
          '${String.fromCharCode(0x41 + _keys.length % 26) * 4}',
      environment: environment,
      status: ApiKeyStatus.active,
      expiresAt: null,
      validUntil: null,
      allowedCidrs: const [],
      lastUsedAt: null,
      createdAt: _behavior.now(),
    );
    _keys.add(key);
    return CreatedApiKey(apiKey: key, secret: '${key.prefix}.$sampleSecret');
  }

  /// Body of every demo secret, after the key prefix.
  static const String sampleSecret = 'shown-once-in-the-demo';

  ApiKeySummary _replaceKey(String apiKeyId, ApiKeyStatus status) =>
      _replace<ApiKeySummary>(
        _keys,
        apiKeyId,
        (key) => key.id == apiKeyId,
        (key) => ApiKeySummary(
          id: key.id,
          serviceAccountId: key.serviceAccountId,
          prefix: key.prefix,
          environment: key.environment,
          status: status,
          expiresAt: key.expiresAt,
          validUntil: key.validUntil,
          allowedCidrs: key.allowedCidrs,
          lastUsedAt: key.lastUsedAt,
          createdAt: key.createdAt,
        ),
      );

  /// Replaces the item of [items] that [matches] with its [change] and
  /// returns the item it replaced; [id] names it when none matches.
  static T _replace<T>(
    List<T> items,
    String id,
    bool Function(T item) matches,
    T Function(T item) change,
  ) {
    final index = items.indexWhere(matches);
    if (index == -1) throw StateError('$id is unknown');
    final old = items[index];
    items[index] = change(old);
    return old;
  }

  @override
  Future<void> setMemberGroups(String userId, List<String> groupIds) =>
      _respond<void>(
        () => _replace<MemberSummary>(
          _members,
          userId,
          (member) => member.userId == userId,
          (member) => MemberSummary(
            userId: member.userId,
            email: member.email,
            displayName: member.displayName,
            groupIds: List.of(groupIds),
            joinedAt: member.joinedAt,
          ),
        ),
        OrganizationOperation.setMemberGroups,
      );

  @override
  Future<void> removeMember(String userId) => _respond<void>(
    () => _members.removeWhere((member) => member.userId == userId),
    OrganizationOperation.removeMember,
  );

  @override
  Future<List<InvitationSummary>> listInvitations() => _respond(
    () => List.of(_invitations),
    OrganizationOperation.listInvitations,
  );

  @override
  Future<void> invite(String email, List<String> groupIds) =>
      _respond<void>(() {
        final next = _invitations.length + 1;
        _invitations.insert(
          0,
          InvitationSummary(
            id: _nextId(next + 0x80),
            email: email,
            groupIds: List.of(groupIds),
            status: InvitationStatus.pending,
            expiresAt: _behavior.now().add(const Duration(days: 7)),
            invitedBy: sampleMemberIds.first,
          ),
        );
      }, OrganizationOperation.invite);

  @override
  Future<void> revokeInvitation(String invitationId) => _respond<void>(
    () => _replace<InvitationSummary>(
      _invitations,
      invitationId,
      (invitation) => invitation.id == invitationId,
      (invitation) => InvitationSummary(
        id: invitation.id,
        email: invitation.email,
        groupIds: invitation.groupIds,
        status: InvitationStatus.revoked,
        expiresAt: invitation.expiresAt,
        invitedBy: invitation.invitedBy,
      ),
    ),
    OrganizationOperation.revokeInvitation,
  );

  @override
  Future<List<CustomerPermissionDefinition>> listCustomerPermissions() =>
      _respond(
        () => List.of(_customerPermissions),
        OrganizationOperation.listCustomerPermissions,
      );

  @override
  Future<void> defineCustomerPermission(String key, String description) =>
      _respond<void>(() {
        final defined = CustomerPermissionDefinition(
          key: key,
          description: description,
        );
        final index = _customerPermissions.indexWhere(
          (item) => item.key == key,
        );
        if (index == -1) {
          _customerPermissions.add(defined);
        } else {
          _customerPermissions[index] = defined;
        }
      }, OrganizationOperation.defineCustomerPermission);

  @override
  Future<void> deleteCustomerPermission(String key) => _respond<void>(() {
    final used =
        _ruleSets.any((ruleSet) => ruleSet.permissions.contains(key)) ||
        _grants.any((grant) => grant.permission == key);
    if (used) {
      throw ApiErrorException(
        ProblemDetails(
          type: 'about:blank',
          title: 'Customer permission in use',
          status: 409,
          code: IdentityErrorCode.customerAccessPermissionInUse.code,
        ),
      );
    }
    _customerPermissions.removeWhere((item) => item.key == key);
  }, OrganizationOperation.deleteCustomerPermission);

  @override
  Future<List<CustomerRuleSet>> listCustomerRuleSets() => _respond(
    () => List.of(_ruleSets),
    OrganizationOperation.listCustomerRuleSets,
  );

  @override
  Future<void> createCustomerRuleSet(String name, List<String> permissions) =>
      _respond<void>(
        () => _ruleSets.add(
          CustomerRuleSet(
            id: _nextId(_customerSeed++),
            name: name,
            permissions: List.of(permissions),
          ),
        ),
        OrganizationOperation.createCustomerRuleSet,
      );

  @override
  Future<void> updateCustomerRuleSet(
    String ruleSetId,
    String name,
    List<String> permissions,
  ) => _respond<void>(
    () => _replace<CustomerRuleSet>(
      _ruleSets,
      ruleSetId,
      (ruleSet) => ruleSet.id == ruleSetId,
      (ruleSet) => CustomerRuleSet(
        id: ruleSet.id,
        name: name,
        permissions: List.of(permissions),
      ),
    ),
    OrganizationOperation.updateCustomerRuleSet,
  );

  @override
  Future<void> deleteCustomerRuleSet(String ruleSetId) => _respond<void>(() {
    _ruleSets.removeWhere((ruleSet) => ruleSet.id == ruleSetId);
    _grants.removeWhere((grant) => grant.ruleSetId == ruleSetId);
  }, OrganizationOperation.deleteCustomerRuleSet);

  @override
  Future<List<CustomerGroup>> listCustomerGroups() => _respond(
    () => List.of(_customerGroups),
    OrganizationOperation.listCustomerGroups,
  );

  @override
  Future<void> createCustomerGroup(
    String name, {
    required bool everyCustomer,
  }) => _respond<void>(
    () => _customerGroups.add(
      CustomerGroup(
        id: _nextId(_customerSeed++),
        name: name,
        everyCustomer: everyCustomer,
      ),
    ),
    OrganizationOperation.createCustomerGroup,
  );

  @override
  Future<void> deleteCustomerGroup(String groupId) => _respond<void>(() {
    _customerGroups.removeWhere((group) => group.id == groupId);
    _grants.removeWhere((grant) => grant.subjectId == groupId);
  }, OrganizationOperation.deleteCustomerGroup);

  @override
  Future<List<CustomerGrant>> listGroupGrants(String groupId) => _respond(
    () => [
      for (final grant in _grants)
        if (grant.subject == CustomerGrantSubject.group &&
            grant.subjectId == groupId)
          grant,
    ],
    OrganizationOperation.listGroupGrants,
  );

  @override
  Future<void> grantRuleSet(String groupId, String ruleSetId) => _respond<void>(
    () => _grants.add(
      CustomerGrant(
        id: _nextId(_customerSeed++),
        subject: CustomerGrantSubject.group,
        subjectId: groupId,
        ruleSetId: ruleSetId,
        createdAt: _behavior.now(),
      ),
    ),
    OrganizationOperation.grantRuleSet,
  );

  @override
  Future<void> revokeCustomerGrant(String grantId) => _respond<void>(
    () => _grants.removeWhere((grant) => grant.id == grantId),
    OrganizationOperation.revokeCustomerGrant,
  );

  static const List<CustomerPermissionDefinition> _sampleCustomerPermissions = [
    CustomerPermissionDefinition(
      key: 'orders:place',
      description: 'Hacer pedidos',
    ),
    CustomerPermissionDefinition(
      key: 'orders:read',
      description: 'Ver sus pedidos',
    ),
    CustomerPermissionDefinition(
      key: 'invoices:read',
      description: 'Ver sus facturas',
    ),
  ];

  static final CustomerRuleSet _sampleRuleSet = CustomerRuleSet(
    id: _nextId(0x200),
    name: 'Compradores',
    permissions: const ['orders:place', 'orders:read'],
  );

  static final CustomerGroup _sampleCustomerGroup = CustomerGroup(
    id: _nextId(0x201),
    name: 'Clientes registrados',
    everyCustomer: true,
  );

  static final ServiceAccountSummary _sampleAccount = ServiceAccountSummary(
    id: sampleServiceAccountId,
    name: 'Integración ERP',
    permissions: const [Permission.tasksRead, Permission.tasksWrite],
    status: ServiceAccountStatus.active,
    pinnedApiVersion: null,
    createdAt: DateTime.utc(2026, 5, 4),
  );

  static final ApiKeySummary _sampleKey = ApiKeySummary(
    id: sampleApiKeyId,
    serviceAccountId: sampleServiceAccountId,
    prefix: 'DEMOLIVEAAAA',
    environment: ApiKeyEnvironment.live,
    status: ApiKeyStatus.active,
    expiresAt: null,
    validUntil: null,
    allowedCidrs: const [],
    lastUsedAt: DateTime.utc(2026, 12, 20),
    createdAt: DateTime.utc(2026, 5, 4),
  );

  static List<MemberSummary> _sampleMembers() => [
    MemberSummary(
      userId: sampleMemberIds[0],
      email: 'ana@ejemplo.com',
      displayName: 'Ana Pérez',
      groupIds: [sampleGroupIds[0]],
      joinedAt: DateTime.utc(2026, 1, 10),
    ),
    MemberSummary(
      userId: sampleMemberIds[1],
      email: 'luis@ejemplo.com',
      displayName: 'Luis Gómez',
      groupIds: [sampleGroupIds[1], sampleGroupIds[2]],
      joinedAt: DateTime.utc(2026, 3, 2),
    ),
    MemberSummary(
      userId: sampleMemberIds[2],
      email: 'marta@ejemplo.com',
      displayName: 'Marta Ruiz',
      groupIds: [sampleGroupIds[2]],
      joinedAt: DateTime.utc(2026, 6, 21),
    ),
  ];

  static List<InvitationSummary> _sampleInvitations() => [
    InvitationSummary(
      id: sampleInvitationId,
      email: 'nuevo@ejemplo.com',
      groupIds: [sampleGroupIds[2]],
      status: InvitationStatus.pending,
      expiresAt: DateTime.utc(2027, 1, 5),
      invitedBy: sampleMemberIds[0],
    ),
  ];
}
