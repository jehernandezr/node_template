import 'package:flutter_test/flutter_test.dart';
import 'package:mf_backoffice/src/data/api_overview_repository.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  test('reads the counts of the region', () async {
    final transport = ScriptedTransport()
      ..json(200, {
        'tenants': 12,
        'tenantsPartial': false,
        'sagasNeedingIntervention': 2,
        'deadLetterMessages': 7,
      });
    final repository = ApiOverviewRepository(
      client: ScriptedApi.client(transport),
    );

    final overview = await repository.overview();

    expect(overview.tenantCount, 12);
    expect(overview.sagasNeedingIntervention, 2);
    expect(overview.deadLetterMessages, 7);
    expect(transport.requests.single.uri.path, '/v1/overview');
  });
}
