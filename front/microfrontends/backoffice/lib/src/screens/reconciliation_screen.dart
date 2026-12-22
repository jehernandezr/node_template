import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';
import 'package:utils/utils.dart' show formatDateTime;

import '../data/reconciliation_repository.dart';
import '../l10n/generated/backoffice_localizations.dart';
import '../shared/constants/backoffice_access.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'async_sliver.dart';
import 'backoffice_page.dart';
import 'reason_dialog.dart';
import 'reconciliation_controller.dart';

/// Open reconciliation exceptions of every service that reconciles, oldest
/// first: each unmatched movement with its run, amount and owner. Super
/// admins and finance give an exception to a person and resolve it with a
/// note.
class ReconciliationScreen extends StatelessWidget {
  /// Reconciliation screen backed by [repository].
  const ReconciliationScreen({
    super.key,
    required this.repository,
    this.showSections = true,
  });

  /// Data source of the screen.
  final ReconciliationRepository repository;

  /// Whether the section navigation shows.
  final bool showSections;

  @override
  Widget build(BuildContext context) =>
      ControllerBuilder<ReconciliationController>(
        create: (_) => ReconciliationController(repository)..start(),
        builder: (context, controller) {
          final l10n = BackofficeLocalizations.of(context);
          return BackofficePage(
            title: l10n.reconciliationTitle,
            subtitle: l10n.reconciliationSubtitle,
            showSections: showSections,
            slivers: [
              AsyncSliver<List<ServiceReconciliationSummary>>(
                value: controller.services,
                onRetry: controller.reload,
                data: (services) => [
                  for (final service in services)
                    ..._service(context, controller, service),
                ],
              ),
            ],
          );
        },
      );

  List<Widget> _service(
    BuildContext context,
    ReconciliationController controller,
    ServiceReconciliationSummary service,
  ) {
    final l10n = BackofficeLocalizations.of(context);
    return [
      SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm),
          child: Text(
            service.available
                ? l10n.reconciliationService(
                    service.service,
                    service.exceptions.length,
                  )
                : l10n.reconciliationUnavailable(service.service),
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
      ),
      if (service.available && service.exceptions.isEmpty)
        SliverToBoxAdapter(
          child: EmptyState(
            icon: Icons.done_all,
            title: l10n.reconciliationEmpty,
          ),
        )
      else
        SliverList.separated(
          itemCount: service.exceptions.length,
          separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
          itemBuilder: (context, index) => _ExceptionCard(
            exception: service.exceptions[index],
            enabled: !controller.isBusy,
            onAssign: (exception) =>
                _assign(context, controller, service.service, exception),
            onResolve: (exception) =>
                _resolve(context, controller, service.service, exception),
          ),
        ),
    ];
  }

  Future<void> _assign(
    BuildContext context,
    ReconciliationController controller,
    String service,
    ReconciliationExceptionSummary exception,
  ) async {
    final owner = await context.showLocalizedDialog<String>(
      builder: (dialogContext) {
        final l10n = BackofficeLocalizations.of(dialogContext);
        return ReasonDialog(
          title: l10n.reconciliationAssign,
          help: l10n.reconciliationAssignHelp,
          label: l10n.reconciliationOwnerLabel,
        );
      },
    );
    if (owner == null || !context.mounted) return;
    final result = await controller.assign(
      service,
      exception.exceptionId,
      owner,
    );
    if (!context.mounted) return;
    _report(
      context,
      result,
      BackofficeLocalizations.of(context).reconciliationAssigned,
    );
  }

  Future<void> _resolve(
    BuildContext context,
    ReconciliationController controller,
    String service,
    ReconciliationExceptionSummary exception,
  ) async {
    final resolution = await context.showLocalizedDialog<String>(
      builder: (dialogContext) {
        final l10n = BackofficeLocalizations.of(dialogContext);
        return ReasonDialog(
          title: l10n.reconciliationResolve,
          help: l10n.reconciliationResolveHelp,
          label: l10n.reconciliationResolutionLabel,
        );
      },
    );
    if (resolution == null || !context.mounted) return;
    final result = await controller.resolve(
      service,
      exception.exceptionId,
      resolution,
    );
    if (!context.mounted) return;
    _report(
      context,
      result,
      BackofficeLocalizations.of(context).reconciliationResolved,
    );
  }

  static void _report(
    BuildContext context,
    ActionResult<bool> result,
    String done,
  ) {
    final l10n = BackofficeLocalizations.of(context);
    showActionResult(
      context,
      result,
      success: switch (result) {
        ActionSucceeded<bool>(:final value) =>
          value ? done : l10n.reconciliationNoLongerOpen,
        ActionFailed<bool>() || ActionSkipped<bool>() => null,
      },
    );
  }
}

class _ExceptionCard extends StatelessWidget {
  const _ExceptionCard({
    required this.exception,
    required this.enabled,
    required this.onAssign,
    required this.onResolve,
  });

  final ReconciliationExceptionSummary exception;
  final bool enabled;
  final ValueChanged<ReconciliationExceptionSummary> onAssign;
  final ValueChanged<ReconciliationExceptionSummary> onResolve;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final theme = Theme.of(context);
    final locale = context.localeTag;
    final reference = exception.reference;
    final owner = exception.ownerId;
    return AppCard(
      key: ValueKey('reconciliation-exception-${exception.exceptionId}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l10n.reconciliationHeading(
              _side(l10n, exception.side),
              exception.amount,
              exception.currency,
            ),
            style: theme.textTheme.titleSmall,
          ),
          Text(l10n.reconciliationMovement(exception.movementId)),
          if (reference != null) Text(l10n.reconciliationReference(reference)),
          Text(
            l10n.reconciliationDates(
              formatDateTime(exception.movementDate, locale: locale),
              formatDateTime(exception.createdAt, locale: locale),
            ),
            style: theme.textTheme.bodySmall,
          ),
          Text(l10n.reconciliationRun(exception.run)),
          Text(
            owner == null
                ? l10n.reconciliationUnassigned
                : l10n.reconciliationOwner(owner),
          ),
          AccessGate(
            rule: BackofficeAccess.reconciliationWork,
            child: Wrap(
              spacing: AppSpacing.sm,
              children: [
                TextButton(
                  key: ValueKey(
                    'reconciliation-assign-${exception.exceptionId}',
                  ),
                  onPressed: enabled ? () => onAssign(exception) : null,
                  child: Text(l10n.reconciliationAssign),
                ),
                TextButton(
                  key: ValueKey(
                    'reconciliation-resolve-${exception.exceptionId}',
                  ),
                  onPressed: enabled ? () => onResolve(exception) : null,
                  child: Text(l10n.reconciliationResolve),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  static String _side(
    BackofficeLocalizations l10n,
    ReconciliationSideKind side,
  ) => switch (side) {
    ReconciliationSideKind.internal => l10n.reconciliationInternal,
    ReconciliationSideKind.external => l10n.reconciliationExternal,
  };
}
