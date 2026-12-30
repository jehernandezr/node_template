import 'package:flutter_test/flutter_test.dart';
import 'package:contracts/contracts.dart'
    show ApiErrorException, PlatformErrorCode;
import 'package:mf_backoffice/src/data/fake_company_console_repository.dart';
import 'package:mf_backoffice/src/shared/enums/backoffice_enums.dart';
import 'package:shell_core/shell_core.dart';

void main() {
  late FakeCompanyConsoleRepository repository;

  setUp(() {
    repository = FakeCompanyConsoleRepository(behavior: DemoBehavior());
  });

  test('a demo company has a placement in every service and billing', () async {
    final console = await repository.console('t-001');

    expect(console.placements, hasLength(5));
    expect(console.placements!.every((p) => p.region == 'eu-west-1'), isTrue);
    expect(console.billing!.planName, 'Pro');
  });

  test('the company being moved has a saga needing intervention', () async {
    final console = await repository.console('t-004');

    final sagas = console.sagas!.expand((s) => s.sagas).toList();
    expect(sagas.single.status, SagaStatus.requiresIntervention);
  });

  test('a demo company shows itself with its current status', () async {
    await repository.changeStatus(
      't-001',
      CompanyStatusChange.suspend,
      reason: 'Unpaid',
    );

    final company = (await repository.console('t-001')).company!;

    expect(company.name, 'Acme Logística');
    expect(company.slug, 'acme-logistica');
    expect(company.status, TenantStatus.suspended);
  });

  test('an unknown company is not found', () async {
    await expectLater(
      repository.console('missing'),
      throwsA(
        isA<ApiErrorException>().having(
          (e) => e.platformCode,
          'platformCode',
          PlatformErrorCode.resourceNotFound,
        ),
      ),
    );
  });

  test('disposing it marks the behavior disposed', () {
    repository.dispose();

    expect(repository.isDisposed, isTrue);
  });

  test('pages the demo companies by slug', () async {
    final paged = FakeCompanyConsoleRepository(
      behavior: DemoBehavior(),
      pageSize: 3,
    );

    final first = await paged.companies();
    final second = await paged.companies(after: first.nextCursor);

    expect(first.items.map((c) => c.slug), [
      'acme-logistica',
      'clinica-norte',
      'fintech-rio',
    ]);
    expect(first.nextCursor, 'fintech-rio');
    expect(second.items.map((c) => c.slug), [
      'panaderia-luna',
      'textiles-andes',
    ]);
    expect(second.nextCursor, isNull);
  });

  test('filters the demo companies by text and status', () async {
    final byName = await repository.companies(query: 'NORTE');
    final provisioning = await repository.companies(
      status: TenantStatus.provisioning,
    );

    expect(byName.items.single.id, 't-003');
    expect(provisioning.items.single.slug, 'textiles-andes');
  });

  test('suspending a company changes its status in the list', () async {
    final status = await repository.changeStatus(
      't-001',
      CompanyStatusChange.suspend,
      reason: 'Unpaid invoices',
    );

    expect(status, TenantStatus.suspended);
    final page = await repository.companies(query: 'acme');
    expect(page.items.single.status, TenantStatus.suspended);
  });

  test('a change that does not apply leaves the status as it was', () async {
    final status = await repository.changeStatus(
      't-004',
      CompanyStatusChange.reactivate,
      reason: 'Still provisioning',
    );

    expect(status, TenantStatus.provisioning);
  });

  test('resolving the stopped saga settles it out of the console', () async {
    final saga = (await repository.console('t-004')).sagas!
        .expand((s) => s.sagas)
        .single;

    final status = await repository.interveneSaga(
      't-004',
      saga.id,
      SagaManualAction.markResolved,
      reason: 'Moved by hand',
    );

    expect(status, SagaStatus.resolved);
    final after = await repository.console('t-004');
    expect(after.sagas!.expand((s) => s.sagas), isEmpty);
  });

  test('retrying the stopped saga runs it again', () async {
    final saga = (await repository.console('t-004')).sagas!
        .expand((s) => s.sagas)
        .single;

    final status = await repository.interveneSaga(
      't-004',
      saga.id,
      SagaManualAction.retryStep,
      reason: 'Dependency is back',
    );

    expect(status, SagaStatus.running);
    final after = await repository.console('t-004');
    expect(
      after.sagas!.expand((s) => s.sagas).single.status,
      SagaStatus.running,
    );
  });

  test('a saga that no longer waits for a person is a conflict', () async {
    await expectLater(
      repository.interveneSaga(
        't-001',
        'unknown',
        SagaManualAction.retryStep,
        reason: 'Nothing to do',
      ),
      throwsA(
        isA<ApiErrorException>().having(
          (e) => e.platformCode,
          'platformCode',
          PlatformErrorCode.conflictVersionMismatch,
        ),
      ),
    );
  });

  test('offers the groups of the other regions as move targets', () async {
    final targets = await repository.moveTargets('t-001');

    expect(targets.map((t) => t.region), ['sa-east-1', 'us-east-1']);
  });

  test('a started move shows as a running saga and blocks another', () async {
    final sagaId = await repository.move(
      't-001',
      'sa-group-1',
      reason: 'Data residency',
    );

    final after = await repository.console('t-001');
    final saga = after.sagas!.expand((s) => s.sagas).single;
    expect(saga.id, sagaId);
    expect(saga.status, SagaStatus.running);
    await expectLater(
      repository.move('t-001', 'us-group-1', reason: 'Again'),
      throwsA(
        isA<ApiErrorException>().having(
          (e) => e.platformCode,
          'platformCode',
          PlatformErrorCode.conflictVersionMismatch,
        ),
      ),
    );
  });

  test('only a suspended company closes, and then it is deleting', () async {
    await expectLater(
      repository.close('t-001', reason: 'Active'),
      throwsA(
        isA<ApiErrorException>().having(
          (e) => e.platformCode,
          'platformCode',
          PlatformErrorCode.conflictVersionMismatch,
        ),
      ),
    );

    final sagaId = await repository.close('t-003', reason: 'Contract ended');

    final after = await repository.console('t-003');
    expect(after.company?.status, TenantStatus.deleting);
    expect(after.sagas!.expand((s) => s.sagas).single.id, sagaId);
  });

  test('a group of the region the company lives in is not a target', () async {
    await expectLater(
      repository.move('t-001', 'eu-group-1', reason: 'Nowhere'),
      throwsA(
        isA<ApiErrorException>().having(
          (e) => e.platformCode,
          'platformCode',
          PlatformErrorCode.validationInvalidInput,
        ),
      ),
    );
  });

  test('changing an unknown company fails as not found', () async {
    await expectLater(
      repository.changeStatus(
        't-999',
        CompanyStatusChange.suspend,
        reason: 'Unknown',
      ),
      throwsA(
        isA<ApiErrorException>().having(
          (e) => e.platformCode,
          'platformCode',
          PlatformErrorCode.resourceNotFound,
        ),
      ),
    );
  });
}
