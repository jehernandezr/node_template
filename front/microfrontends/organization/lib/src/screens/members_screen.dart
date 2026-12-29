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
                    if (context.can(OrganizationAccess.customersRead))
                      AppButton(
                        label: l10n.customerAccessTitle,
                        variant: AppButtonVariant.secondary,
                        onPressed: () =>
                            context.go(OrganizationPaths.customerAccess),
                      ),
                    if (context.can(OrganizationAccess.serviceAccounts))
                      AppButton(
                        label: l10n.serviceAccountsTitle,
                        variant: AppButtonVariant.secondary,
                        onPressed: () =>
                            context.go(OrganizationPaths.serviceAccounts),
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
                  ItemCard(
                    title: member.displayName,
                    lines: [
                      member.email,
                      l10n.groupsOf(members.groupNames(member.groupIds)),
                    ],
                    actions: [
                      if (manage && !controller.isBusy) ...[
                        (
                          l10n.memberEditGroups,
                          Icons.group_outlined,
                          () =>
                              _editGroups(context, controller, members, member),
                        ),
                        (
                          l10n.memberRemove,
                          Icons.person_remove_outlined,
                          () => _remove(context, controller, member),
                        ),
                      ],
                    ],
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
    await context.report(
      controller.setGroups(member, choice.ids),
      l10n.memberGroupsUpdated,
    );
  }

  Future<void> _remove(
    BuildContext context,
    MembersController controller,
    MemberSummary member,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    if (!await context.confirm(
          l10n.memberRemove,
          l10n.memberRemoveMessage(member.displayName),
        ) ||
        !context.mounted) {
      return;
    }
    await context.report(controller.remove(member), l10n.memberRemoved);
  }
}
