import 'dart:convert';

import 'package:api/api.dart';
import 'package:contracts/contracts.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_account/src/data/api_account_repository.dart';
import 'package:mf_account/src/shared/enums/account_enums.dart';
import 'package:mf_account/src/shared/types/account_types.dart';
import 'package:test_utils/test_utils.dart';

const _id = '0193f1c2-0000-7000-8000-000000000001';

Map<String, Object?> _session(String id, {bool current = false}) => {
  'id': id,
  'deviceName': 'Chrome',
  'platform': 'web',
  'lastSeenAt': '2026-11-12T10:00:00.000Z',
  'current': current,
};

void main() {
  late ScriptedTransport transport;
  late ApiAccountRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiAccountRepository(
      client: ApiClient(
        transport: transport,
        baseUri: Uri.parse('https://api.example.com'),
        accessToken: () async => 'token',
      ),
    );
  });

  group('invalid requests never reach the transport', () {
    test('revoking a session with a malformed id', () async {
      await expectLater(
        repository.revokeSession('not-a-uuid'),
        throwsA(isA<ContractViolationException>()),
      );
      expect(transport.requests, isEmpty);
    });
  });

  group('sessions', () {
    test('lists every page with the page size of the contract', () async {
      transport
        ..json(200, {
          'items': [_session(_id, current: true)],
          'nextCursor': 'c1',
        })
        ..json(200, {
          'items': [_session('0193f1c2-0000-7000-8000-000000000002')],
          'nextCursor': null,
        });
      final sessions = await repository.listSessions();
      expect(sessions.map((s) => s.current), [true, false]);
      expect(sessions.first.platform, ClientPlatform.web);
      expect(transport.requests, hasLength(2));
      final first = transport.requests.first;
      expect(first.method, 'GET');
      expect(first.uri.path, '/v1/me/sessions');
      expect(first.uri.queryParameters['limit'], '100');
      expect(first.headers['authorization'], 'Bearer token');
      expect(transport.requests.last.uri.queryParameters['after'], 'c1');
    });

    test('revokes one session with DELETE on its path', () async {
      transport.empty(204);
      await repository.revokeSession(_id);
      final request = transport.requests.single;
      expect(request.method, 'DELETE');
      expect(request.uri.path, '/v1/me/sessions/$_id');
    });

    test('revokes the other sessions and returns the count', () async {
      transport.json(200, {'revoked': 3});
      expect(await repository.revokeOtherSessions(), 3);
      expect(
        transport.requests.single.uri.path,
        '/v1/me/sessions/revoke-others',
      );
    });

    test('an API error reaches the caller', () async {
      transport.json(401, {
        'type': 'about:blank',
        'title': 'Revoked',
        'status': 401,
        'code': 'IDENTITY.SESSION.REVOKED',
      });
      await expectLater(
        repository.listSessions(),
        throwsA(isA<ApiErrorException>()),
      );
    });
  });

  test('lists trusted devices', () async {
    transport.json(200, {
      'items': [
        {
          'id': _id,
          'name': 'iPhone',
          'platform': 'ios',
          'lastSeenAt': '2026-11-12T10:00:00.000Z',
          'verifier': true,
        },
      ],
      'nextCursor': null,
    });
    final devices = await repository.listDevices();
    expect(devices.single.verifier, isTrue);
    expect(devices.single.platform, ClientPlatform.ios);
    expect(transport.requests.single.uri.path, '/v1/me/devices');
  });

  group('account', () {
    test('reads the profile and the name of the active tenant', () async {
      transport
        ..json(200, {
          'id': _id,
          'email': 'ana@example.com',
          'emailVerifiedAt': null,
          'displayName': 'Ana Gómez',
          'locale': 'es',
          'status': 'active',
          'homeTenantId': _id,
          'lastTenantId': null,
        })
        ..json(200, {
          'id': _id,
          'slug': 'acme',
          'name': 'Acme',
          'region': 'co',
          'kind': 'organization',
          'status': 'active',
          'customerSignUp': 'closed',
          'customerGuests': 'closed',
          'customerGuestRetentionDays': null,
        });

      final profile = await repository.loadProfile();

      expect(
        (profile.name, profile.email, profile.tenantName),
        ('Ana Gómez', 'ana@example.com', 'Acme'),
      );
      expect(transport.requests.map((request) => request.uri.path), [
        '/v1/me',
        '/v1/tenant',
      ]);
    });

    test('edits the name, the email and the password', () async {
      transport
        ..json(200, {
          'id': _id,
          'email': 'ana@example.com',
          'emailVerifiedAt': null,
          'displayName': 'Ana María',
          'locale': 'es',
          'status': 'active',
          'homeTenantId': _id,
          'lastTenantId': null,
        })
        ..empty(202)
        ..empty(204)
        ..empty(204);

      await repository.updateName('Ana María');
      await repository.requestEmailChange('ana@new.example.com');
      await repository.confirmEmailChange('123456');
      await repository.changePassword(current: 'old-pass', next: 'new-pass');

      expect(transport.requests.map((r) => '${r.method} ${r.uri.path}'), [
        'PATCH /v1/me',
        'POST /v1/me/email-changes',
        'POST /v1/me/email-changes/confirm',
        'POST /v1/me/password',
      ]);
      expect(jsonDecode(transport.requests.first.body!), {
        'displayName': 'Ana María',
      });
    });

    test('a malformed new email never reaches the transport', () async {
      await expectLater(
        repository.requestEmailChange('not-an-email'),
        throwsA(isA<ContractViolationException>()),
      );
      expect(transport.requests, isEmpty);
    });

    test('shows the strongest factor and every passkey', () async {
      transport
        ..json(200, {
          'factors': ['device_otp', 'totp', 'recovery_code'],
        })
        ..json(200, {
          'items': [
            {
              'id': _id,
              'name': 'MacBook',
              'createdAt': '2026-11-12T10:00:00.000Z',
              'lastUsedAt': null,
              'backedUp': true,
            },
          ],
          'nextCursor': null,
        });

      final security = await repository.loadSecurity();

      expect(security.mfa.method, MfaFactor.totp);
      expect(security.mfa.enabled, isTrue);
      expect(security.passkeys.single.name, 'MacBook');
      expect(transport.requests.last.uri.path, '/v1/me/passkeys');
    });

    test('untrusts a device and regenerates the recovery codes', () async {
      transport
        ..empty(204)
        ..json(201, {
          'codes': ['abcde-12345', 'fghij-67890'],
        });

      await repository.removeDeviceTrust(_id);
      final codes = await repository.regenerateRecoveryCodes();

      expect(codes, ['abcde-12345', 'fghij-67890']);
      expect(transport.requests.map((r) => '${r.method} ${r.uri.path}'), [
        'POST /v1/me/devices/$_id/untrust',
        'POST /v1/me/mfa/recovery-codes',
      ]);
    });

    test('enrolls and removes the authenticator app', () async {
      transport
        ..json(201, {
          'secret': 'JBSWY3DPEHPK3PXP',
          'otpauthUri': 'otpauth://totp/Acme:ana?secret=JBSWY3DPEHPK3PXP',
        })
        ..json(200, {
          'codes': ['abcde-12345'],
        })
        ..empty(204);

      final enrollment = await repository.startTotpEnrollment();
      final codes = await repository.confirmTotpEnrollment('123456');
      await repository.removeTotp();

      expect(enrollment.secret, 'JBSWY3DPEHPK3PXP');
      expect(codes, ['abcde-12345']);
      expect(transport.requests.map((r) => '${r.method} ${r.uri.path}'), [
        'POST /v1/me/mfa/totp',
        'POST /v1/me/mfa/totp/confirm',
        'DELETE /v1/me/mfa/totp',
      ]);
    });

    test('starts the deletion of the account', () async {
      transport.json(202, {'sagaId': _id});

      await repository.deleteAccount();

      expect(transport.requests.single.uri.path, '/v1/me/deletion');
    });

    test('asks the files API for a download link', () async {
      transport.json(200, {
        'url': 'https://files.example.com/doc.pdf',
        'method': 'GET',
        'headers': <Object>[],
        'expiresAt': '2026-11-12T10:05:00.000Z',
      });

      final link = await repository.fileLink(_id);

      expect(link, Uri.parse('https://files.example.com/doc.pdf'));
      expect(
        transport.requests.single.uri.path,
        '/v1/files/$_id/download-link',
      );
    });

    test('does not register a passkey without WebAuthn', () async {
      expect(repository.canRegisterPasskey, isFalse);
      await expectLater(
        repository.addPasskey('Portátil'),
        throwsUnsupportedError,
      );
      expect(transport.requests, isEmpty);
    });

    test('registers the passkey the platform makes from the options', () async {
      final options = <String>[];
      final withPasskeys = ApiAccountRepository(
        client: repository.client,
        createPasskey: (json) async {
          options.add(json);
          return 'eyJpZCI6ImNyZWQtMSJ9';
        },
      );
      transport
        ..json(201, {
          'challengeId': _id,
          'optionsJson': 'eyJjaGFsbGVuZ2UiOiJhYmMifQ',
        })
        ..json(201, {
          'id': _id,
          'name': 'Portátil',
          'createdAt': '2026-11-12T10:00:00.000Z',
          'lastUsedAt': null,
          'backedUp': false,
        });

      await withPasskeys.addPasskey('Portátil');

      expect(withPasskeys.canRegisterPasskey, isTrue);
      expect(options, ['eyJjaGFsbGVuZ2UiOiJhYmMifQ']);
      expect(transport.requests.map((r) => r.uri.path), [
        '/v1/me/passkeys/registration-options',
        '/v1/me/passkeys',
      ]);
      expect(jsonDecode(transport.requests.last.body as String), {
        'challengeId': _id,
        'credentialJson': 'eyJpZCI6ImNyZWQtMSJ9',
        'name': 'Portátil',
      });
    });
  });

  group('agreements', () {
    const agreementId = '0193f1c2-0000-7000-8000-0000000000a1';
    const versionId = '0193f1c2-0000-7000-8000-0000000000a2';
    const sha = 'n4bQgYhMfWWaL+qgxVrQFaO/TxsrC4Is0V1sFbDwCgg=';

    Map<String, Object?> acceptance({String subject = 'user'}) => {
      'acceptanceId': '0193f1c2-0000-7000-8000-0000000000a3',
      'agreementId': agreementId,
      'key': 'marketing',
      'title': 'Marketing',
      'revocable': true,
      'versionId': versionId,
      'version': 2,
      'subject': subject,
      'acceptedBy': _id,
      'method': 'code',
      'acceptedAt': '2026-11-12T10:00:00.000Z',
      'evidenceFileId': '0193f1c2-0000-7000-8000-0000000000a4',
    };

    Agreement pending({bool forTenant = false}) => Agreement(
      id: agreementId,
      title: 'Marketing',
      version: '2',
      versionId: versionId,
      sha256: sha,
      required: false,
      method: AgreementMethod.code,
      forTenant: forTenant,
    );

    test(
      'reads the pending agreements with their method and subject',
      () async {
        transport.json(200, {
          'items': [
            {
              'agreementId': agreementId,
              'key': 'msa',
              'type': 'contract',
              'subject': 'tenant',
              'requirement': 'blocking',
              'revocable': false,
              'title': 'MSA',
              'versionId': versionId,
              'version': 3,
              'fileId': '0193f1c2-0000-7000-8000-0000000000a4',
              'sha256': sha,
              'language': 'es',
              'method': 'device_signature',
              'blocking': false,
              'dueAt': '2026-12-01T00:00:00.000Z',
            },
          ],
        });

        final [msa] = await repository.listPendingAgreements();

        expect(transport.requests.single.uri.path, '/v1/agreements/pending');
        expect(msa.required, isTrue);
        expect(msa.forTenant, isTrue);
        expect(msa.method, AgreementMethod.deviceSignature);
        expect(msa.graceUntil, DateTime.utc(2026, 12));
        expect(msa.fileId, '0193f1c2-0000-7000-8000-0000000000a4');
      },
    );

    test('reads the acceptances with their evidence', () async {
      transport.json(200, {
        'items': [acceptance()],
      });

      final [marketing] = await repository.listAcceptedAgreements();

      expect(marketing.title, 'Marketing');
      expect(marketing.withdrawable, isTrue);
      expect(marketing.evidenceFileId, '0193f1c2-0000-7000-8000-0000000000a4');
    });

    test('accepts with the emailed code', () async {
      transport.json(201, {
        'codeId': _id,
        'expiresAt': '2026-11-12T10:10:00.000Z',
      });
      transport.json(201, acceptance());

      final codeId = await repository.sendAgreementCode(pending());
      await repository.acceptAgreement(
        pending(),
        code: (codeId: codeId, code: '123456'),
      );

      final [issue, accept] = transport.requests;
      expect(issue.uri.path, '/v1/agreements/versions/$versionId/codes');
      expect(accept.uri.path, '/v1/agreements/versions/$versionId/acceptances');
      expect(jsonDecode(accept.body!), {
        'sha256': sha,
        'code': {'codeId': _id, 'code': '123456'},
      });
    });

    test('a tenant agreement goes through the tenant routes', () async {
      transport.json(201, acceptance(subject: 'tenant'));
      transport.json(200, acceptance(subject: 'tenant'));

      await repository.acceptAgreement(pending(forTenant: true));
      await repository.withdrawAgreement(
        AgreementAcceptance(
          agreementId: agreementId,
          title: 'Marketing',
          version: '2',
          acceptedAt: DateTime.utc(2026),
          forTenant: true,
        ),
      );

      expect(transport.requests.map((r) => r.uri.path), [
        '/v1/agreements/versions/$versionId/tenant-acceptances',
        '/v1/agreements/$agreementId/tenant-revocation',
      ]);
    });
  });
}
