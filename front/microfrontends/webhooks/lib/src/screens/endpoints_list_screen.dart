import 'package:contracts/contracts.dart' show EndpointStatus, EndpointView;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/webhooks_repository.dart';
import '../l10n/generated/webhooks_localizations.dart';
import '../l10n/webhooks_labels.dart';
import '../shared/constants/webhooks_paths.dart';
import '../shared/types/endpoint_draft.dart';
import 'endpoints_list_controller.dart';
import 'widgets/endpoint_form_dialog.dart';
import 'widgets/secret_dialog.dart';
import 'widgets/status_badge.dart';

/// Route `/webhooks`: the endpoints of the tenant, a button that registers
/// one, and a tap opens the detail of one.
class EndpointsListScreen extends StatelessWidget {
  /// Creates the list backed by [repository].
  const EndpointsListScreen({super.key, required this.repository});

  /// Source of the endpoints.
  final WebhooksRepository repository;

  /// The repository is part of the key: a new identity gets a new controller.
  @override
  Widget build(BuildContext context) =>
      ControllerBuilder<EndpointsListController>(
        key: ObjectKey(repository),
        create: (_) => EndpointsListController(repository)..start(),
        builder: (context, controller) {
          final l10n = WebhooksLocalizations.of(context);
          return AppPage(
            title: l10n.screenTitle,
            floatingActionButton: FloatingActionButton.extended(
              onPressed: controller.isBusy
                  ? null
                  : () => _register(context, controller),
              icon: const Icon(Icons.add),
              label: Text(l10n.addEndpoint),
            ),
            body: AsyncValueView<List<EndpointView>>(
              value: controller.endpoints,
              errorMessage: l10n.loadError,
              onRetry: controller.start,
              data: (endpoints) => endpoints.isEmpty
                  ? EmptyState(
                      icon: Icons.webhook_outlined,
                      title: l10n.emptyTitle,
                      message: l10n.emptyMessage,
                    )
                  : _EndpointsList(endpoints: endpoints),
            ),
          );
        },
      );

  Future<void> _register(
    BuildContext context,
    EndpointsListController controller,
  ) async {
    final draft = await context.showLocalizedDialog<EndpointDraft>(
      builder: (_) => const EndpointFormDialog(),
    );
    if (draft == null) return;
    final result = await controller.create(draft);
    if (!context.mounted) return;
    final l10n = WebhooksLocalizations.of(context);
    if (result case ActionSucceeded(:final value)) {
      await context.showLocalizedDialog<void>(
        barrierDismissible: false,
        builder: (_) => SecretDialog(secret: value.secret),
      );
      if (!context.mounted) return;
    }
    showActionResult(context, result, success: l10n.endpointCreated);
  }
}

class _EndpointsList extends StatelessWidget {
  const _EndpointsList({required this.endpoints});

  final List<EndpointView> endpoints;

  @override
  Widget build(BuildContext context) {
    final l10n = WebhooksLocalizations.of(context);
    return ContentColumn(
      child: ListView.separated(
        padding: const EdgeInsetsDirectional.fromSTEB(
          AppSpacing.md,
          AppSpacing.md,
          AppSpacing.md,
          AppSpacing.xl * 2,
        ),
        itemCount: endpoints.length,
        separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
        itemBuilder: (context, index) {
          final endpoint = endpoints[index];
          final description = endpoint.description;
          return AppCard(
            key: ValueKey(endpoint.endpointId),
            onTap: () => context.go(WebhooksPaths.detail(endpoint.endpointId)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: AppSpacing.sm,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      endpoint.url,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    StatusBadge(
                      label: l10n.endpointStatusLabel(endpoint.status),
                      alert: endpoint.status == EndpointStatus.disabled,
                    ),
                  ],
                ),
                if (description != null) Text(description),
                MetaLine(
                  parts: [
                    for (final type in endpoint.eventTypes)
                      l10n.eventLabel(type),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
