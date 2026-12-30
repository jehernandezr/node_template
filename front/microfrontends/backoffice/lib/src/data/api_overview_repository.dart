import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import '../shared/types/backoffice_types.dart';
import 'overview_repository.dart';

/// [OverviewRepository] over the backoffice API's `GET /v1/overview`.
final class ApiOverviewRepository implements OverviewRepository {
  /// Repository over the backoffice API through [_client].
  ApiOverviewRepository({required this._client});

  final ApiClient _client;

  @override
  void dispose() {}

  @override
  Future<BackofficeOverview> overview() async {
    final result = await _client.send(
      api.BackofficeApiRoutes.getOverview,
      const api.Empty(),
    );
    return BackofficeOverview(
      tenantCount: result.tenants,
      sagasNeedingIntervention: result.sagasNeedingIntervention,
      deadLetterMessages: result.deadLetterMessages,
    );
  }
}
