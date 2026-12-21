import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/api_feature_flags_repository.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  late ScriptedTransport transport;
  late ApiFeatureFlagsRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiFeatureFlagsRepository(
      client: ScriptedApi.client(transport),
    );
  });

  test('reads the rules of a service and where each comes from', () async {
    transport.json(200, {
      'service': 'identity',
      'editable': true,
      'flags': [
        {
          'flag': 'log-level',
          'enabled': true,
          'rolloutPercent': 0,
          'users': <Object>[],
          'tenants': ['t-1'],
          'plans': <Object>[],
          'groups': <Object>[],
          'variant': 'debug',
          'source': 'stored',
        },
      ],
    });

    final flags = await repository.flags('identity');

    expect(transport.requests.single.uri.path, '/v1/flags/identity');
    expect(flags.editable, isTrue);
    expect(flags.flags.single.tenants, ['t-1']);
    expect(flags.flags.single.stored, isTrue);
  });

  test('stores a rule with the reason', () async {
    transport.json(200, {'flag': 'log-level', 'change': 'limit_reached'});

    final change = await repository.put(
      'identity',
      const FlagRuleView(flag: 'log-level', enabled: true, rolloutPercent: 5),
      reason: 'why',
    );

    final request = transport.requests.single;
    expect(request.uri.path, '/v1/flags/identity/log-level');
    expect(request.method, 'PUT');
    expect(
      (jsonDecode(request.body!) as Map<String, Object?>)['reason'],
      'why',
    );
    expect(change, FlagChange.limitReached);
  });

  test('removes a stored rule with the reason in the body', () async {
    transport.json(200, {'flag': 'log-level', 'change': 'not_found'});

    final change = await repository.remove(
      'identity',
      'log-level',
      reason: 'why',
    );

    expect(
      transport.requests.single.uri.path,
      '/v1/flags/identity/log-level/remove',
    );
    expect(change, FlagChange.notFound);
  });
}
