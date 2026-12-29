import 'package:contracts/contracts.dart' show MemberSummary;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';
import '../l10n/generated/organization_localizations.dart';
import '../shared/constants/organization_access.dart';
import '../shared/constants/organization_paths.dart';
import '../shared/types/organization_types.dart';
import 'members_controller.dart';
import 'widgets/organization_widgets.dart';

/// Route `/organization`: the members with their groups, links to the
/// invitations and the settings, and, with `identity:members:manage`, the
/// group changes and removals.
class MembersScreen extends StatelessWidget {
  /// Members screen backed by [repository].
  const MembersScreen({
    super.key,
    required this.repository,
    required this.requestStepUp,
  });

  /// Source of the members.
  final OrganizationRepository repository;

  /// The shell's step-up, for the changes to the members.
  final Future<bool> Function() requestStepUp;

  @override
  Widget build(BuildContext context) => ControllerBuilder<MembersController>(
    key: ObjectKey(repository),
    create: (context) => MembersController(
      repository,
      stepUp: StepUpGate.fromContext(
        context,
        rule: OrganizationAccess.stepUp,
        request: requestStepUp,
      ),
    )..start(),
    builder: (context, controller) {
      final l10n = OrganizationLocalizations.of(context);
      final manage = context.can(OrganizationAccess.manageMembers);
      return AppPage(
        title: l10n.screenTitle,
        body: AsyncValueView<GroupedItems<MemberSummary>>(
          value: controller.members,
          errorMessage: l10n.loadError,
          onRetry: controller.start,
          data: (members) => ContentColumn(
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.md),
              children: [
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  children: [
                    AppButton(
                      label: l10n.accessTitle,
                      variant: AppButtonVariant.secondary,
                      onPressed: () => context.go(OrganizationPaths.access),
                    ),
                    if (context.can(OrganizationAccess.invitations))
                      AppButton(
                        label: l10n.invitationsTitle,
                        variant: AppButtonVariant.secondary,
                        onPressed: () =>
                            context.go(OrganizationPaths.invitations),
                      ),
                    if (context.can(OrganizationAccess.settings))
                      AppButton(
                        label: l10n.settingsTitle,
                        variant: AppButtonVariant.secondary,
                        onPressed: () => context.go(OrganizationPaths.settings),
                      ),
                  ],
                ),
                if (members.items.isEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: AppSpacing.md),
                    child: Text(l10n.membersEmpty),
                  ),
                for (final member in members.items)
                  Padding(
                    padding: const EdgeInsets.only(top: AppSpacing.sm),
                    child: _MemberCard(
                      member: member,
                      groups: members.groupNames(member.groupIds),
                      onEditGroups: manage && !controller.isBusy
                          ? () => _editGroups(
                              context,
                              controller,
                              members,
                              member,
                            )
                          : null,
                      onRemove: manage && !controller.isBusy
                          ? () => _remove(context, controller, member)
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

  Future<void> _editGroups(
    BuildContext context,
    MembersController controller,
    GroupedItems<MemberSummary> members,
    MemberSummary member,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final choice = await context.showLocalizedDialog<Picked>(
      builder: (dialogContext) => PickDialog(
        title: l10n.memberEditGroups,
        submitLabel: l10n.memberEditGroups,
        optionsLabel: l10n.groupsLabel,
        options: members.groupOptions,
        selected: member.groupIds,
      ),
    );
    if (choice == null || !context.mounted) return;
    final result = await controller.setGroups(member, choice.ids);
    if (context.mounted) {
      showActionResult(context, result, success: l10n.memberGroupsUpdated);
    }
  }

  Future<void> _remove(
    BuildContext context,
    MembersController controller,
    MemberSummary member,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final confirmed = await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: l10n.memberRemove,
        message: l10n.memberRemoveMessage(member.displayName),
        submitLabel: l10n.memberRemove,
      ),
    );
    if (confirmed == null || !context.mounted) return;
    final result = await controller.remove(member);
    if (context.mounted) {
      showActionResult(context, result, success: l10n.memberRemoved);
    }
  }
}

class _MemberCard extends StatelessWidget {
  const _MemberCard({
    required this.member,
    required this.groups,
    required this.onEditGroups,
    required this.onRemove,
  });

  final MemberSummary member;
  final List<String> groups;
  final VoidCallback? onEditGroups;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final l10n = OrganizationLocalizations.of(context);
    final theme = Theme.of(context);
    return AppCard(
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(member.displayName, style: theme.textTheme.titleMedium),
                const SizedBox(height: AppSpacing.xs),
                Text(member.email),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  groups.isEmpty
                      ? l10n.noGroups
                      : l10n.groupsLine(groups.join(', ')),
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
          if (onEditGroups != null)
            IconButton(
              tooltip: l10n.memberEditGroups,
              icon: const Icon(Icons.group_outlined),
              onPressed: onEditGroups,
            ),
          if (onRemove != null)
            IconButton(
              tooltip: l10n.memberRemove,
              icon: const Icon(Icons.person_remove_outlined),
              onPressed: onRemove,
            ),
        ],
      ),
    );
  }
}
