import 'package:contracts/contracts.dart' as api;
import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/api_company_console_repository.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:test_utils/test_utils.dart';

import '../utils/company_console_json.dart';

void main() {
  late ScriptedTransport transport;
  late ApiCompanyConsoleRepository repository;

  setUp(() {
    transport = ScriptedTransport();
    repository = ApiCompanyConsoleRepository(
      client: ScriptedApi.client(transport),
    );
  });

  test('pages the companies with the search, status and cursor', () async {
    transport.json(200, companyPageJson());

    final page = await repository.companies(
      query: 'ac',
      status: TenantStatus.suspended,
      after: 'aaa',
    );

    expect(page.items.single.slug, 'acme');
    expect(page.items.single.status, TenantStatus.suspended);
    expect(page.nextCursor, 'acme');
    expect(page.partial, isTrue);
    final uri = transport.requests.single.uri;
    expect(uri.path, '/v1/companies');
    expect(uri.queryParameters, {
      'q': 'ac',
      'status': 'suspended',
      'after': 'aaa',
    });
  });

  test('leaves the search out of the request when it is empty', () async {
    transport.json(200, companyPageJson(nextCursor: null, partial: false));

    await repository.companies();

    expect(transport.requests.single.uri.queryParameters, isEmpty);
  });

  test('reads the console of the company from the backoffice API', () async {
    transport.json(200, consoleJson());

    final console = await repository.console(consoleTenantId);

    expect(console.tenantId, consoleTenantId);
    expect(console.placements, hasLength(2));
    expect(console.billing!.planName, 'Pro');
    expect(
      transport.requests.single.uri.path,
      '/v1/companies/$consoleTenantId',
    );
  });

  test('suspends and reactivates a company with the reason', () async {
    transport
      ..json(200, {'tenantId': consoleTenantId, 'status': 'suspended'})
      ..json(200, {'tenantId': consoleTenantId, 'status': 'active'});

    final suspended = await repository.changeStatus(
      consoleTenantId,
      CompanyStatusChange.suspend,
      reason: 'Unpaid invoices',
    );
    final reactivated = await repository.changeStatus(
      consoleTenantId,
      CompanyStatusChange.reactivate,
      reason: 'Invoices paid',
    );

    expect(suspended, TenantStatus.suspended);
    expect(reactivated, TenantStatus.active);
    expect(transport.requests.map((r) => (r.method, r.uri.path)), [
      ('POST', '/v1/companies/$consoleTenantId/suspend'),
      ('POST', '/v1/companies/$consoleTenantId/reactivate'),
    ]);
    expect(transport.bodyOf(0), {'reason': 'Unpaid invoices'});
  });

  test('intervenes in a saga of the company with the reason', () async {
    const sagaId = '0193f1c2-0000-7000-8000-0000000000a1';
    transport.json(200, {'sagaId': sagaId, 'status': 'compensating'});

    final status = await repository.interveneSaga(
      consoleTenantId,
      sagaId,
      SagaManualAction.forceCompensation,
      reason: 'Customer cancelled the move',
    );

    expect(status, SagaStatus.compensating);
    expect(transport.requests.single.method, 'POST');
    expect(
      transport.requests.single.uri.path,
      '/v1/companies/$consoleTenantId/sagas/$sagaId/intervene',
    );
    expect(transport.bodyOf(0), {
      'intervention': 'compensate',
      'reason': 'Customer cancelled the move',
    });
  });

  test('lists the move targets of the company', () async {
    transport.json(200, {
      'targets': [
        {'group': 'sa-group-1', 'region': 'sa-east-1'},
      ],
    });

    final targets = await repository.moveTargets(consoleTenantId);

    expect(targets.single.group, 'sa-group-1');
    expect(targets.single.region, 'sa-east-1');
    expect(transport.requests.single.method, 'GET');
    expect(
      transport.requests.single.uri.path,
      '/v1/companies/$consoleTenantId/move-targets',
    );
  });

  test('moves the company with the group and the reason', () async {
    const moveId = '0193f1c2-0000-7000-8000-0000000000c1';
    const sagaId = '0193f1c2-0000-7000-8000-0000000000c2';
    transport.json(200, {'moveId': moveId, 'sagaId': sagaId});

    final started = await repository.move(
      consoleTenantId,
      'sa-group-1',
      reason: 'Data residency',
    );

    expect(started, sagaId);
    expect(transport.requests.single.method, 'POST');
    expect(
      transport.requests.single.uri.path,
      '/v1/companies/$consoleTenantId/move',
    );
    expect(transport.bodyOf(0), {
      'targetGroup': 'sa-group-1',
      'reason': 'Data residency',
    });
  });

  test('closes the company with the reason', () async {
    const erasureId = '0193f1c2-0000-7000-8000-0000000000d1';
    const sagaId = '0193f1c2-0000-7000-8000-0000000000d2';
    transport.json(200, {'erasureId': erasureId, 'sagaId': sagaId});

    final started = await repository.close(
      consoleTenantId,
      reason: 'Contract ended',
    );

    expect(started, sagaId);
    expect(transport.requests.single.method, 'POST');
    expect(
      transport.requests.single.uri.path,
      '/v1/companies/$consoleTenantId/delete',
    );
    expect(transport.bodyOf(0), {'reason': 'Contract ended'});
  });

  test('a refused request reaches the caller as an API error', () async {
    transport.problem(ProblemFixtures.withCode('IDENTITY.AUTH.FORBIDDEN'));

    await expectLater(
      repository.console(consoleTenantId),
      throwsA(isA<api.ApiErrorException>()),
    );
  });

  test('disposing it releases nothing', () {
    expect(repository.dispose, returnsNormally);
  });
}
