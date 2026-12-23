import 'package:shell_core/shell_core.dart';

import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'reconciliation_repository.dart';

/// In-memory reconciliation of the demo: billing with a paid invoice the
/// settlement report missed and a settlement line no invoice explains.
/// Assigning changes the owner and resolving takes the exception off the list.
final class FakeReconciliationRepository implements ReconciliationRepository {
  /// Demo repository with the latency and failures of [_behavior].
  FakeReconciliationRepository({required this._behavior});

  final DemoBehavior _behavior;

  final List<ReconciliationExceptionSummary> _open = [
    ReconciliationExceptionSummary(
      exceptionId: 'exc-1',
      run: 'demo-tenant/gateway-2026-12',
      side: ReconciliationSideKind.internal,
      movementId: 'inv-0042',
      amount: '189000',
      currency: 'COP',
      movementDate: DateTime.utc(2026, 12, 1, 14),
      reference: 'FAC-000042',
      ownerId: null,
      createdAt: DateTime.utc(2026, 12, 4, 6),
    ),
    ReconciliationExceptionSummary(
      exceptionId: 'exc-2',
      run: 'demo-tenant/gateway-2026-12',
      side: ReconciliationSideKind.external,
      movementId: 'line-981',
      amount: '-3500',
      currency: 'COP',
      movementDate: DateTime.utc(2026, 12, 3, 9),
      reference: null,
      ownerId: 'finance-ana',
      createdAt: DateTime.utc(2026, 12, 4, 6),
    ),
  ];

  /// Whether the scope already released this repository.
  bool get isDisposed => _behavior.isDisposed;

  @override
  void dispose() => _behavior.dispose();

  @override
  Future<List<ServiceReconciliationSummary>> exceptions() => _behavior.respond(
    () => [
      ServiceReconciliationSummary(
        service: 'billing',
        available: true,
        exceptions: List<ReconciliationExceptionSummary>.unmodifiable(_open),
      ),
    ],
    operation: BackofficeOperation.listReconciliationExceptions,
  );

  @override
  Future<bool> assign(String service, String exceptionId, String ownerId) =>
      _behavior.respond(() {
        final index = _open.indexWhere((e) => e.exceptionId == exceptionId);
        if (index < 0) return false;
        final current = _open[index];
        _open[index] = ReconciliationExceptionSummary(
          exceptionId: current.exceptionId,
          run: current.run,
          side: current.side,
          movementId: current.movementId,
          amount: current.amount,
          currency: current.currency,
          movementDate: current.movementDate,
          reference: current.reference,
          ownerId: ownerId,
          createdAt: current.createdAt,
        );
        return true;
      }, operation: BackofficeOperation.assignReconciliationException);

  @override
  Future<bool> resolve(String service, String exceptionId, String resolution) =>
      _behavior.respond(() {
        final before = _open.length;
        _open.removeWhere((e) => e.exceptionId == exceptionId);
        return _open.length < before;
      }, operation: BackofficeOperation.resolveReconciliationException);
}
