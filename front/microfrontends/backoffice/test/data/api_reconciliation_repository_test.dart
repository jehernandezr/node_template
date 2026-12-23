import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/api_reconciliation_repository.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:test_utils/test_utils.dart';

final _exception = {
  'exceptionId': 'exc-1',
  'run': 'tenant-1/gateway-2026-12',
  'side': 'external',
  'movementId': 'line-981',
  'amount': '-3500',
  'currency': 'COP',
  'movementDate': '2026-12-03T09:00:00.000Z',
  'reference': null,
  'counterparty': null,
  'state': 'open',
  'ownerId': null,
  'resolution': null,
  'resolvedBy': null,
  'createdAt': '2026-12-04T06:00:00.000Z',
  'resolvedAt': null,
};

void main() {
  late ScriptedTransport transport;
  late ApiReconciliationRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiReconciliationRepository(
      client: ScriptedApi.client(transport),
    );
  });

  test('reads the open exceptions of every service that reconciles', () async {
    transport.json(200, {
      'services': [
        {
          'service': 'billing',
          'available': true,
          'exceptions': [_exception],
        },
      ],
    });

    final services = await repository.exceptions();

    expect(transport.requests.single.uri.path, '/v1/reconciliation');
    final exception = services.single.exceptions.single;
    expect(exception.side, ReconciliationSideKind.external);
    expect(exception.amount, '-3500');
    expect(exception.movementDate, DateTime.utc(2026, 12, 3, 9));
    expect(exception.ownerId, isNull);
  });

  test('assigns an exception to its owner', () async {
    transport.json(200, {'exceptionId': 'exc-1', 'changed': true});

    expect(await repository.assign('billing', 'exc-1', 'ana'), isTrue);
    expect(
      transport.requests.single.uri.path,
      '/v1/reconciliation/billing/exceptions/exc-1/assign',
    );
    expect(
      (jsonDecode(transport.requests.single.body!)
          as Map<String, Object?>)['ownerId'],
      'ana',
    );
  });

  test(
    'resolves an exception and reports one that was no longer open',
    () async {
      transport.json(200, {'exceptionId': 'exc-1', 'changed': false});

      expect(
        await repository.resolve('billing', 'exc-1', 'Bank fee.'),
        isFalse,
      );
      expect(
        transport.requests.single.uri.path,
        '/v1/reconciliation/billing/exceptions/exc-1/resolve',
      );
    },
  );
}
