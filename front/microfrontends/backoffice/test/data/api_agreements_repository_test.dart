import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/api_agreements_repository.dart';
import 'package:mf_backoffice/src/shared/types/backoffice_types.dart';
import 'package:test_utils/test_utils.dart';

const _fileId = '0190a5d0-0000-7000-8000-000000000001';
const _sha = 'n4bQgYhMfWWaL+qgxVrQFaO/TxsrC4Is0V1sFbDwCgg=';

Map<String, Object?> _version({List<Object?>? audiences}) => {
  'fileId': _fileId,
  'sha256': _sha,
  'language': 'es',
  'effectiveAt': '2026-01-01T00:00:00.000Z',
  'change': 'major',
  'graceDays': 7,
  'audiences':
      audiences ??
      [
        {'kind': 'everyone'},
      ],
  'versionId': '0190a5d0-0000-7000-8000-000000000002',
  'agreementId': '0190a5d0-0000-7000-8000-000000000003',
  'version': 2,
  'publishedAt': '2025-12-01T00:00:00.000Z',
};

void main() {
  late ScriptedTransport transport;
  late ApiAgreementsRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiAgreementsRepository(client: ScriptedApi.client(transport));
  });

  test('reads every agreement with its versions and audiences', () async {
    transport.json(200, {
      'items': [
        {
          'key': 'terms',
          'type': 'terms_of_service',
          'subject': 'user',
          'requirement': 'blocking',
          'revocable': false,
          'title': 'Terms',
          'method': 'code',
          'agreementId': '0190a5d0-0000-7000-8000-000000000003',
          'versions': [
            _version(
              audiences: [
                {'kind': 'role', 'value': 'admin'},
              ],
            ),
          ],
        },
      ],
    });

    final agreements = await repository.list();

    expect(transport.requests.single.uri.path, '/v1/agreements');
    final terms = agreements.single;
    expect(terms.type, 'terms_of_service');
    expect(terms.blocking, isTrue);
    expect(terms.method, 'code');
    expect(terms.versions.single.major, isTrue);
    expect(terms.versions.single.audiences, ['role:admin']);
  });

  test('publishes a version for everyone with its definition', () async {
    transport.json(201, _version());

    final version = await repository.publish(
      AgreementDraft(
        key: 'terms',
        title: 'Terms',
        type: 'privacy_policy',
        subject: 'tenant',
        blocking: false,
        revocable: true,
        method: 'device_signature',
        fileId: _fileId,
        sha256: _sha,
        language: 'es',
        effectiveAt: DateTime.utc(2026),
        major: false,
        graceDays: 7,
      ),
    );

    final request = transport.requests.single;
    expect(request.uri.path, '/v1/agreements/versions');
    expect(request.method, 'POST');
    final body = jsonDecode(request.body!) as Map<String, Object?>;
    expect(body['agreement'], containsPair('requirement', 'optional'));
    expect(body['agreement'], containsPair('method', 'device_signature'));
    expect(body['version'], containsPair('change', 'minor'));
    expect((body['version']! as Map<String, Object?>)['audiences'], [
      {'kind': 'everyone'},
    ]);
    expect(version.version, 2);
    expect(version.audiences, ['everyone']);
  });

  test('refuses a draft with an unknown wire code', () {
    expect(
      () => repository.publish(
        AgreementDraft(
          key: 'terms',
          title: 'Terms',
          type: 'poem',
          subject: 'user',
          blocking: true,
          revocable: false,
          method: 'click',
          fileId: _fileId,
          sha256: _sha,
          language: 'es',
          effectiveAt: DateTime.utc(2026),
          major: true,
          graceDays: 0,
        ),
      ),
      throwsArgumentError,
    );
    expect(transport.requests, isEmpty);
  });
}
