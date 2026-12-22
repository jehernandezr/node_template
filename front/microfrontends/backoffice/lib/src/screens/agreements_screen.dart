import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';
import 'package:utils/utils.dart' show formatDateTime;

import '../data/agreements_repository.dart';
import '../l10n/generated/backoffice_localizations.dart';
import '../shared/constants/backoffice_access.dart';
import '../shared/types/backoffice_types.dart';
import 'agreement_version_dialog.dart';
import 'agreements_controller.dart';
import 'async_sliver.dart';
import 'backoffice_page.dart';
import 'sliver_gap.dart';

/// Every agreement with its versions, newest first. Only `superAdmin`
/// publishes a version, of an existing agreement or of a new one, for
/// everyone; the versions already published never change.
class AgreementsScreen extends StatelessWidget {
  /// Agreements screen backed by [repository].
  const AgreementsScreen({
    super.key,
    required this.repository,
    this.showSections = true,
  });

  /// Data source of the screen.
  final AgreementsRepository repository;

  /// Whether the section navigation shows.
  final bool showSections;

  @override
  Widget build(BuildContext context) => ControllerBuilder<AgreementsController>(
    create: (_) => AgreementsController(repository)..start(),
    builder: (context, controller) {
      final l10n = BackofficeLocalizations.of(context);
      return BackofficePage(
        title: l10n.agreementsTitle,
        subtitle: l10n.agreementsSubtitle,
        showSections: showSections,
        slivers: [
          SliverToBoxAdapter(
            child: Align(
              alignment: AlignmentDirectional.centerEnd,
              child: AccessGate(
                rule: BackofficeAccess.agreementPublish,
                child: FilledButton(
                  key: const Key('agreements-new'),
                  onPressed: controller.isBusy
                      ? null
                      : () => _publish(context, controller, null),
                  child: Text(l10n.agreementsNew),
                ),
              ),
            ),
          ),
          const SliverGap(AppSpacing.md),
          AsyncSliver<List<AgreementSummary>>(
            value: controller.agreements,
            onRetry: controller.reload,
            data: (agreements) => [
              if (agreements.isEmpty)
                SliverToBoxAdapter(
                  child: EmptyState(
                    icon: Icons.gavel_outlined,
                    title: l10n.agreementsEmpty,
                  ),
                )
              else
                SliverList.separated(
                  itemCount: agreements.length,
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: AppSpacing.sm),
                  itemBuilder: (context, index) => _AgreementCard(
                    agreement: agreements[index],
                    busy: controller.isBusy,
                    onPublish: (agreement) =>
                        _publish(context, controller, agreement),
                  ),
                ),
            ],
          ),
        ],
      );
    },
  );

  Future<void> _publish(
    BuildContext context,
    AgreementsController controller,
    AgreementSummary? agreement,
  ) async {
    final draft = await context.showLocalizedDialog<AgreementDraft>(
      builder: (_) => AgreementVersionDialog(initial: agreement),
    );
    if (draft == null || !context.mounted) return;
    final result = await controller.publish(draft);
    if (!context.mounted) return;
    final l10n = BackofficeLocalizations.of(context);
    showActionResult(
      context,
      result,
      success: switch (result) {
        ActionSucceeded<AgreementVersionSummary>(:final value) =>
          l10n.agreementsPublished(value.version),
        ActionFailed<AgreementVersionSummary>() ||
        ActionSkipped<AgreementVersionSummary>() => null,
      },
    );
  }
}

class _AgreementCard extends StatelessWidget {
  const _AgreementCard({
    required this.agreement,
    required this.busy,
    required this.onPublish,
  });

  final AgreementSummary agreement;
  final bool busy;
  final ValueChanged<AgreementSummary> onPublish;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final theme = Theme.of(context);
    return AppCard(
      key: ValueKey('agreements-${agreement.key}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l10n.agreementsCardTitle(agreement.title, agreement.key),
            style: theme.textTheme.titleSmall,
          ),
          Text(
            l10n.agreementsCardDetail(
              agreement.type,
              agreement.subject,
              agreement.method,
            ),
            style: theme.textTheme.bodySmall,
          ),
          Text(
            [
              agreement.blocking
                  ? l10n.agreementsBlocking
                  : l10n.agreementsOptional,
              if (agreement.revocable) l10n.agreementsRevocable,
            ].join(' · '),
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: AppSpacing.xs),
          for (final version in agreement.versions.reversed)
            Text(
              l10n.agreementsVersion(
                version.version,
                version.language,
                formatDateTime(version.effectiveAt, locale: context.localeTag),
                version.major ? l10n.agreementsMajor : l10n.agreementsMinor,
                version.audiences.join(', '),
              ),
              key: ValueKey('agreements-${agreement.key}-v${version.version}'),
            ),
          AccessGate(
            rule: BackofficeAccess.agreementPublish,
            child: TextButton(
              key: ValueKey('agreements-publish-${agreement.key}'),
              onPressed: busy ? null : () => onPublish(agreement),
              child: Text(l10n.agreementsNewVersion),
            ),
          ),
        ],
      ),
    );
  }
}
