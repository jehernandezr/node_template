import 'package:flutter_test/flutter_test.dart';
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

  test('an unknown company has no placement, sagas or plan', () async {
    final console = await repository.console('missing');

    expect(console.placements!.every((p) => p.region == null), isTrue);
    expect(console.sagas!.every((s) => s.sagas.isEmpty), isTrue);
    expect(console.billing!.planName, isNull);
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
}
