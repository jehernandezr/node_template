import 'dart:convert';

import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_verifier/src/data/api_verifier_repository.dart';
import 'package:test_utils/test_utils.dart';

const _challenge = '0193f1c2-0000-7000-8000-000000000001';

void main() {
  late ScriptedTransport transport;
  final signed = <(String, List<String>)>[];

  ApiVerifierRepository repository({bool registered = true}) =>
      ApiVerifierRepository(
        client: ScriptedApi.client(transport),
        sign: (action, bound) async {
          signed.add((action, bound));
          return registered
              ? DeviceSignatureFields(
                  deviceId: 'dv1_device',
                  timestamp: DateTime.utc(2026, 12, 29, 10),
                  nonce: 'bm9uY2Utbm9uY2Utbm9uY2U',
                  signature: 'c2lnbmF0dXJl',
                )
              : null;
        },
        clock: () => DateTime.utc(2026, 12, 29, 10),
      );

  setUp(() {
    transport = ScriptedTransport();
    signed.clear();
  });

  test('pulls the approval with its code and context', () async {
    transport.json(200, {
      'approvals': [
        {
          'challengeId': _challenge,
          'code': '12345678',
          'requestedAt': '2026-12-29T09:59:00.000Z',
          'expiresAt': '2026-12-29T10:02:00.000Z',
          'context': {'browser': 'Firefox', 'os': 'Linux'},
        },
      ],
    });
    final verifier = repository();

    final challenge = await verifier.pending().first;

    expect(challenge?.id, _challenge);
    expect(challenge?.context.browser, 'Firefox');
    expect(challenge?.validFor, const Duration(minutes: 2));
    expect(await verifier.autoCode(_challenge), '12345678');
    final request = transport.requests.single;
    expect(request.uri.path, '/v1/auth/device-approvals/pull');
    expect(jsonDecode(request.body!)['deviceId'], 'dv1_device');
    expect(signed.single.$1, IdentityRoutes.pullDeviceApprovals.id);
    expect(signed.single.$2, isEmpty);
  });

  test('denies an approval with the challenge in the signature', () async {
    transport.empty(204);

    await repository().deny(_challenge);

    expect(
      transport.requests.single.uri.path,
      '/v1/auth/device-approvals/$_challenge/deny',
    );
    expect(signed.single.$1, IdentityRoutes.denyDeviceApproval.id);
    expect(signed.single.$2, [_challenge]);
  });

  test('a device never registered has nothing to pull', () async {
    expect(await repository(registered: false).pending().first, isNull);
    expect(transport.requests, isEmpty);
  });
}
