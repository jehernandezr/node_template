const consoleTenantId = '0193f1c2-0000-7000-8000-0000000000d1';
const consoleSagaId = '0193f1c2-0000-7000-8000-0000000000e1';

Map<String, Object?> consoleSaga({
  String status = 'requires_intervention',
  String direction = 'forward',
}) => {
  'sagaId': consoleSagaId,
  'type': 'tenant-move',
  'status': status,
  'direction': direction,
  'currentStep': 2,
  'attempts': 3,
  'lastErrorCode': 'PLATFORM.DEPENDENCY.UNAVAILABLE',
  'startedAt': '2026-12-01T09:00:00.000Z',
  'updatedAt': '2026-12-01T09:30:00.000Z',
};

Map<String, Object?> consoleSummary() => {
  'tenantId': consoleTenantId,
  'subscription': {
    'id': '0193f1c2-0000-7000-8000-0000000000b1',
    'plan': {
      'id': '0193f1c2-0000-7000-8000-0000000000a1',
      'name': 'Pro',
      'price': {'amountMinor': 9900000, 'currency': 'COP'},
      'periodicity': 'monthly',
      'quotas': <Object?>[],
      'features': <String>[],
    },
    'status': 'past_due',
    'period': {'start': '2026-11-01', 'end': '2026-11-30'},
  },
  'usage': <Object?>[],
  'openInvoices': [
    {
      'id': '0193f1c2-0000-7000-8000-0000000000c1',
      'number': 'F-0005',
      'period': {'start': '2026-10-01', 'end': '2026-10-31'},
      'status': 'issued',
      'currency': 'COP',
      'total': {'amountMinor': 9900000, 'currency': 'COP'},
    },
  ],
};

Map<String, Object?> consoleJson() => {
  'tenantId': consoleTenantId,
  'company': {
    'available': true,
    'tenant': {
      'id': consoleTenantId,
      'slug': 'acme',
      'name': 'Acme',
      'region': 'eu-west-1',
      'kind': 'organization',
      'customerSignUp': 'closed',
      'customerGuests': 'closed',
      'customerGuestRetentionDays': null,
      'status': 'active',
    },
  },
  'placements': [
    {
      'service': 'identity',
      'available': true,
      'placement': {
        'region': 'sa-east-1',
        'status': 'active',
        'dedicated': false,
        'version': 3,
        'shards': [
          {'logicalShard': 'identity-0', 'instance': 'db-a'},
          {'logicalShard': 'identity-1', 'instance': null},
        ],
      },
    },
    {'service': 'tasks', 'available': false, 'placement': null},
  ],
  'sagas': [
    {
      'service': 'identity',
      'available': true,
      'sagas': [consoleSaga()],
    },
  ],
  'billing': {'available': true, 'summary': consoleSummary()},
};

/// One page of the company list as the backoffice API answers it.
Map<String, Object?> companyPageJson({
  String status = 'suspended',
  String? nextCursor = 'acme',
  bool partial = true,
}) => {
  'items': [
    {
      'id': consoleTenantId,
      'slug': 'acme',
      'name': 'Acme',
      'region': 'eu-west-1',
      'kind': 'organization',
      'customerSignUp': 'closed',
      'customerGuests': 'closed',
      'customerGuestRetentionDays': null,
      'status': status,
      'createdAt': '2026-12-01T09:00:00.000Z',
    },
  ],
  'nextCursor': nextCursor,
  'partial': partial,
};
