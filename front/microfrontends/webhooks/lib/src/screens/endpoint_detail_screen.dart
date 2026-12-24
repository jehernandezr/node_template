import 'package:contracts/contracts.dart'
    show DeliveryStatus, DeliveryView, EndpointStatus, WebhooksLimits;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';
import 'package:utils/utils.dart' show formatDateTime;

import '../data/webhooks_repository.dart';
import '../l10n/generated/webhooks_localizations.dart';
import '../l10n/webhooks_labels.dart';
import '../shared/constants/webhooks_paths.dart';
import '../shared/types/endpoint_detail.dart';
import 'endpoint_detail_controller.dart';
import 'widgets/confirm_dialog.dart';
import 'widgets/secret_dialog.dart';
import 'widgets/status_badge.dart';

/// Route `/webhooks/:id`: one endpoint with its actions (rotate the secret,
/// enable, delete) and its latest deliveries, where a failed one can be sent
/// again.
class EndpointDetailScreen extends StatelessWidget {
  /// Creates the page of the endpoint [endpointId].
  const EndpointDetailScreen({
    super.key,
    required this.repository,
    required this.endpointId,
  });

  /// Source of the endpoint.
  final WebhooksRepository repository;

  /// Id of the endpoint shown.
  final String endpointId;

  /// A deep link has nothing to pop, so going back goes to the list.
  @override
  Widget build(BuildContext context) =>
      ControllerBuilder<EndpointDetailController>(
        key: ValueKey((repository, endpointId)),
        create: (_) =>
            EndpointDetailController(repository, endpointId: endpointId)
              ..start(),
        builder: (context, controller) {
          final l10n = WebhooksLocalizations.of(context);
          return AppPage(
            title: l10n.detailTitle,
            onBack: () => context.go(WebhooksPaths.list),
            body: AsyncValueView<EndpointDetail>(
              value: controller.detail,
              errorMessage: l10n.loadError,
              onRetry: controller.start,
              data: (detail) => _DetailBody(
                detail: detail,
                busy: controller.isBusy,
                onRotate: () => _rotate(context, controller),
                onEnable: () => _enable(context, controller),
                onDelete: () => _delete(context, controller),
                onReplay: (id) => _replay(context, controller, id),
              ),
            ),
          );
        },
      );

  Future<void> _rotate(
    BuildContext context,
    EndpointDetailController controller,
  ) async {
    final l10n = WebhooksLocalizations.of(context);
    final confirmed = await context.showLocalizedDialog<bool>(
      builder: (_) => ConfirmDialog(
        title: l10n.rotateConfirmTitle,
        message: l10n.rotateConfirmMessage(WebhooksLimits.previousSecretHours),
        confirmLabel: l10n.rotateSecret,
      ),
    );
    if (confirmed != true) return;
    final result = await controller.rotateSecret();
    if (!context.mounted) return;
    if (result case ActionSucceeded(:final value)) {
      await context.showLocalizedDialog<void>(
        barrierDismissible: false,
        builder: (_) => SecretDialog(secret: value.secret),
      );
      return;
    }
    showActionResult(context, result);
  }

  Future<void> _enable(
    BuildContext context,
    EndpointDetailController controller,
  ) async {
    final result = await controller.enable();
    if (!context.mounted) return;
    showActionResult(
      context,
      result,
      success: WebhooksLocalizations.of(context).endpointEnabled,
    );
  }

  Future<void> _delete(
    BuildContext context,
    EndpointDetailController controller,
  ) async {
    final l10n = WebhooksLocalizations.of(context);
    final confirmed = await context.showLocalizedDialog<bool>(
      builder: (_) => ConfirmDialog(
        title: l10n.deleteConfirmTitle,
        message: l10n.deleteConfirmMessage,
        confirmLabel: l10n.delete,
      ),
    );
    if (confirmed != true) return;
    final result = await controller.delete();
    if (!context.mounted) return;
    showActionResult(context, result, success: l10n.endpointDeleted);
    if (result is ActionSucceeded<void>) context.go(WebhooksPaths.list);
  }

  Future<void> _replay(
    BuildContext context,
    EndpointDetailController controller,
    String deliveryId,
  ) async {
    final result = await controller.replay(deliveryId);
    if (!context.mounted) return;
    showActionResult(
      context,
      result,
      success: WebhooksLocalizations.of(context).deliveryReplayed,
    );
  }
}

class _DetailBody extends StatelessWidget {
  const _DetailBody({
    required this.detail,
    required this.busy,
    required this.onRotate,
    required this.onEnable,
    required this.onDelete,
    required this.onReplay,
  });

  final EndpointDetail detail;
  final bool busy;
  final VoidCallback onRotate;
  final VoidCallback onEnable;
  final VoidCallback onDelete;
  final ValueChanged<String> onReplay;

  @override
  Widget build(BuildContext context) {
    final l10n = WebhooksLocalizations.of(context);
    final theme = Theme.of(context);
    final locale = context.localeTag;
    final endpoint = detail.endpoint;
    final active = endpoint.status == EndpointStatus.active;
    final description = endpoint.description;
    return ContentColumn(
      child: ListView(
        padding: const EdgeInsetsDirectional.all(AppSpacing.md),
        children: [
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: AppSpacing.sm,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    SelectableText(
                      endpoint.url,
                      style: theme.textTheme.titleMedium,
                    ),
                    StatusBadge(
                      label: l10n.endpointStatusLabel(endpoint.status),
                      alert: !active,
                    ),
                  ],
                ),
                if (description != null) Text(description),
                const SizedBox(height: AppSpacing.sm),
                MetaLine(
                  parts: [
                    for (final type in endpoint.eventTypes)
                      l10n.eventLabel(type),
                  ],
                ),
                MetaLine(
                  parts: [
                    l10n.createdLabel(
                      formatDateTime(endpoint.createdAt, locale: locale),
                    ),
                    l10n.rotatedLabel(
                      formatDateTime(endpoint.secretRotatedAt, locale: locale),
                    ),
                  ],
                ),
                if (!active) ...[
                  const SizedBox(height: AppSpacing.sm),
                  Text(l10n.disabledNotice),
                ],
                const SizedBox(height: AppSpacing.md),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  children: [
                    if (!active)
                      AppButton(
                        label: l10n.enable,
                        onPressed: busy ? null : onEnable,
                      ),
                    AppButton(
                      label: l10n.rotateSecret,
                      variant: AppButtonVariant.secondary,
                      onPressed: busy ? null : onRotate,
                    ),
                    AppButton(
                      label: l10n.delete,
                      variant: AppButtonVariant.danger,
                      onPressed: busy ? null : onDelete,
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          Semantics(
            header: true,
            child: Text(
              l10n.deliveriesTitle,
              style: theme.textTheme.titleMedium,
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          if (detail.deliveries.isEmpty) Text(l10n.deliveriesEmpty),
          for (final delivery in detail.deliveries)
            Padding(
              padding: const EdgeInsetsDirectional.only(bottom: AppSpacing.sm),
              child: _DeliveryCard(
                key: ValueKey(delivery.deliveryId),
                delivery: delivery,
                onReplay: active && !busy
                    ? () => onReplay(delivery.deliveryId)
                    : null,
              ),
            ),
        ],
      ),
    );
  }
}

class _DeliveryCard extends StatelessWidget {
  const _DeliveryCard({super.key, required this.delivery, this.onReplay});

  final DeliveryView delivery;
  final VoidCallback? onReplay;

  @override
  Widget build(BuildContext context) {
    final l10n = WebhooksLocalizations.of(context);
    final locale = context.localeTag;
    final failed = delivery.status == DeliveryStatus.failed;
    final lastAttemptAt = delivery.lastAttemptAt;
    final responseStatus = delivery.lastResponseStatus;
    final lastError = delivery.lastError;
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: AppSpacing.sm,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                l10n.eventLabel(delivery.eventType),
                style: Theme.of(context).textTheme.titleSmall,
              ),
              StatusBadge(
                label: l10n.deliveryStatusLabel(delivery.status),
                alert: failed,
              ),
            ],
          ),
          MetaLine(
            parts: [
              formatDateTime(delivery.createdAt, locale: locale),
              l10n.attemptsLabel(delivery.attempts),
              if (lastAttemptAt != null)
                l10n.lastAttemptLabel(
                  formatDateTime(lastAttemptAt, locale: locale),
                ),
              if (responseStatus != null)
                l10n.responseLabel(responseStatus)
              else
                ?lastError,
            ],
          ),
          if (failed) ...[
            const SizedBox(height: AppSpacing.sm),
            AppButton(
              label: l10n.replay,
              variant: AppButtonVariant.secondary,
              onPressed: onReplay,
            ),
          ],
        ],
      ),
    );
  }
}
