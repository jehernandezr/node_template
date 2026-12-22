import 'package:api/api.dart';
import 'package:contracts/contracts.dart' as api;

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'reconciliation_repository.dart';

/// [ReconciliationRepository] over the backoffice API, with the generated
/// [api.BackofficeApiRoutes] and an [ApiClient] that carries the backoffice
/// token. Problems reach the caller as [api.ApiErrorException].
final class ApiReconciliationRepository implements ReconciliationRepository {
  /// Repository over the backoffice API through [_client].
  ApiReconciliationRepository({required this._client});

  final ApiClient _client;

  @override
  Future<List<ServiceReconciliationSummary>> exceptions() async {
    final result = await _client.send(
      api.BackofficeApiRoutes.listReconciliationExceptions,
      const api.Empty(),
    );
    return [
      for (final service in result.services)
        ServiceReconciliationSummary(
          service: service.service,
          available: service.available,
          exceptions: [
            for (final exception in service.exceptions) _exception(exception),
          ],
        ),
    ];
  }

  @override
  Future<bool> assign(
    String service,
    String exceptionId,
    String ownerId,
  ) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.assignReconciliationException,
      api.AssignReconciliationExceptionRequest(
        service: service,
        exceptionId: exceptionId,
        ownerId: ownerId,
      ),
    );
    return result.changed;
  }

  @override
  Future<bool> resolve(
    String service,
    String exceptionId,
    String resolution,
  ) async {
    final result = await _client.send(
      api.BackofficeApiRoutes.resolveReconciliationException,
      api.ResolveReconciliationExceptionRequest(
        service: service,
        exceptionId: exceptionId,
        resolution: resolution,
      ),
    );
    return result.changed;
  }

  static ReconciliationExceptionSummary _exception(
    api.ReconciliationException exception,
  ) => ReconciliationExceptionSummary(
    exceptionId: exception.exceptionId,
    run: exception.run,
    side: switch (api.ReconciliationSide.tryParse(exception.side)) {
      api.ReconciliationSide.internal => ReconciliationSideKind.internal,
      api.ReconciliationSide.external ||
      null => ReconciliationSideKind.external,
    },
    movementId: exception.movementId,
    amount: exception.amount,
    currency: exception.currency,
    movementDate: exception.movementDate,
    reference: exception.reference,
    ownerId: exception.ownerId,
    createdAt: exception.createdAt,
  );

  @override
  void dispose() {}
}
