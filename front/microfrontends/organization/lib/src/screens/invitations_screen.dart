import 'package:contracts/contracts.dart'
    show InvitationStatus, InvitationSummary;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';
import 'package:utils/utils.dart' show formatDate;

import '../data/organization_repository.dart';
import '../l10n/generated/organization_localizations.dart';
import '../shared/constants/organization_access.dart';
import '../shared/constants/organization_paths.dart';
import '../shared/types/organization_types.dart';
import 'invitations_controller.dart';
import 'widgets/organization_widgets.dart';

/// Route `/organization/invitations`: every invitation with its state, a new
/// one sent after a step-up, and the pending ones revoked.
class InvitationsScreen extends StatelessWidget {
  /// Invitations screen backed by [repository].
  const InvitationsScreen({
    super.key,
    required this.repository,
    required this.requestStepUp,
  });

  /// Source of the invitations.
  final OrganizationRepository repository;

  /// The shell's step-up, for sending an invitation.
  final Future<bool> Function() requestStepUp;

  @override
  Widget build(BuildContext context) =>
      ControllerBuilder<InvitationsController>(
        key: ObjectKey(repository),
        create: (context) => InvitationsController(
          repository,
          stepUp: StepUpGate.fromContext(
            context,
            rule: OrganizationAccess.stepUp,
            request: requestStepUp,
          ),
        )..start(),
        builder: (context, controller) {
          final l10n = OrganizationLocalizations.of(context);
          return AppPage(
            title: l10n.invitationsTitle,
            onBack: () => context.go(OrganizationPaths.members),
            body: AsyncValueView<GroupedItems<InvitationSummary>>(
              value: controller.invitations,
              errorMessage: l10n.loadError,
              onRetry: controller.start,
              data: (invitations) => ContentColumn(
                child: ListView(
                  padding: const EdgeInsets.all(AppSpacing.md),
                  children: [
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: AppButton(
                        label: l10n.invite,
                        onPressed: controller.isBusy
                            ? null
                            : () => _invite(context, controller, invitations),
                      ),
                    ),
                    if (invitations.items.isEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: AppSpacing.md),
                        child: Text(l10n.invitationsEmpty),
                      ),
                    for (final invitation in invitations.items)
                      Padding(
                        padding: const EdgeInsets.only(top: AppSpacing.sm),
                        child: _InvitationCard(
                          invitation: invitation,
                          groups: invitations.groupNames(invitation.groupIds),
                          onRevoke:
                              invitation.status == InvitationStatus.pending &&
                                  !controller.isBusy
                              ? () => _revoke(context, controller, invitation)
                              : null,
                        ),
                      ),
                  ],
                ),
              ),
            ),
          );
        },
      );

  Future<void> _invite(
    BuildContext context,
    InvitationsController controller,
    GroupedItems<InvitationSummary> invitations,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final choice = await context.showLocalizedDialog<Picked>(
      builder: (dialogContext) => PickDialog(
        title: l10n.invite,
        submitLabel: l10n.invite,
        optionsLabel: l10n.groupsLabel,
        options: invitations.groupOptions,
        textLabel: l10n.emailLabel,
        textKey: 'invitation-email',
        keyboardType: TextInputType.emailAddress,
      ),
    );
    if (choice == null || !context.mounted) return;
    final result = await controller.invite(choice.text, choice.ids);
    if (context.mounted) {
      showActionResult(context, result, success: l10n.invitationSent);
    }
  }

  Future<void> _revoke(
    BuildContext context,
    InvitationsController controller,
    InvitationSummary invitation,
  ) async {
    final result = await controller.revoke(invitation);
    if (context.mounted) {
      showActionResult(
        context,
        result,
        success: OrganizationLocalizations.of(context).invitationRevoked,
      );
    }
  }
}

class _InvitationCard extends StatelessWidget {
  const _InvitationCard({
    required this.invitation,
    required this.groups,
    required this.onRevoke,
  });

  final InvitationSummary invitation;
  final List<String> groups;
  final VoidCallback? onRevoke;

  @override
  Widget build(BuildContext context) {
    final l10n = OrganizationLocalizations.of(context);
    final theme = Theme.of(context);
    final revoke = onRevoke;
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(invitation.email, style: theme.textTheme.titleMedium),
          const SizedBox(height: AppSpacing.xs),
          MetaLine(
            parts: [
              _statusLabel(l10n, invitation.status),
              l10n.invitationExpires(
                formatDate(invitation.expiresAt, locale: context.localeTag),
              ),
            ],
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            groups.isEmpty ? l10n.noGroups : l10n.groupsLine(groups.join(', ')),
            style: theme.textTheme.bodySmall,
          ),
          if (revoke != null) ...[
            const SizedBox(height: AppSpacing.sm),
            AppButton(
              label: l10n.invitationRevoke,
              variant: AppButtonVariant.danger,
              onPressed: revoke,
            ),
          ],
        ],
      ),
    );
  }

  static String _statusLabel(
    OrganizationLocalizations l10n,
    InvitationStatus status,
  ) => switch (status) {
    InvitationStatus.pending => l10n.invitationPending,
    InvitationStatus.accepted => l10n.invitationAccepted,
    InvitationStatus.revoked => l10n.invitationRevokedStatus,
    InvitationStatus.expired => l10n.invitationExpired,
  };
}
