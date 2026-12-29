import 'package:contracts/contracts.dart'
    show GroupSummary, Permission, RoleSummary;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';
import '../l10n/generated/organization_localizations.dart';
import '../shared/constants/organization_access.dart';
import '../shared/constants/organization_paths.dart';
import '../shared/types/organization_types.dart';
import 'access_controller.dart';
import 'widgets/organization_widgets.dart';

/// Route `/organization/access`: the groups with their roles and the roles
/// with their permissions. `identity:groups:manage` edits the groups and
/// `identity:roles:manage` the roles; system roles and groups keep their
/// name.
class AccessScreen extends StatelessWidget {
  /// Groups and roles screen backed by [repository].
  const AccessScreen({
    super.key,
    required this.repository,
    required this.requestStepUp,
  });

  /// Source of the groups and roles.
  final OrganizationRepository repository;

  /// The shell's step-up, for the roles of a group and the role changes.
  final Future<bool> Function() requestStepUp;

  static final List<PickOption> _permissionOptions = [
    for (final permission in Permission.values)
      (id: permission.wireCode, label: permission.wireCode),
  ];

  @override
  Widget build(BuildContext context) => ControllerBuilder<AccessController>(
    key: ObjectKey(repository),
    create: (context) => AccessController(
      repository,
      stepUp: StepUpGate.fromContext(
        context,
        rule: OrganizationAccess.stepUp,
        request: requestStepUp,
      ),
    )..start(),
    builder: (context, controller) {
      final l10n = OrganizationLocalizations.of(context);
      final idle = !controller.isBusy;
      final groups = idle && context.can(OrganizationAccess.manageGroups);
      final roles = idle && context.can(OrganizationAccess.manageRoles);
      return AppPage(
        title: l10n.accessTitle,
        onBack: () => context.go(OrganizationPaths.members),
        body: AsyncValueView<AccessCatalog>(
          value: controller.catalog,
          errorMessage: l10n.loadError,
          onRetry: controller.start,
          data: (catalog) => ContentColumn(
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.md),
              children: [
                _SectionHeader(
                  title: l10n.groupsLabel,
                  actionLabel: l10n.groupCreate,
                  onAction: groups
                      ? () => _createGroup(context, controller)
                      : null,
                ),
                for (final group in catalog.groups)
                  _AccessCard(
                    title: group.name,
                    lines: [
                      l10n.groupMembers(group.memberCount),
                      _names(l10n, catalog.roleNames(group.roleIds)),
                    ],
                    actions: [
                      if (groups)
                        (
                          l10n.groupRoles,
                          Icons.badge_outlined,
                          () => _setRoles(context, controller, catalog, group),
                        ),
                      if (groups && !group.system) ...[
                        (
                          l10n.groupRename,
                          Icons.edit_outlined,
                          () => _renameGroup(context, controller, group),
                        ),
                        (
                          l10n.groupDelete,
                          Icons.delete_outline,
                          () => _deleteGroup(context, controller, group),
                        ),
                      ],
                    ],
                  ),
                const SizedBox(height: AppSpacing.lg),
                _SectionHeader(
                  title: l10n.rolesLabel,
                  actionLabel: l10n.roleCreate,
                  onAction: roles ? () => _editRole(context, controller) : null,
                ),
                for (final role in catalog.roles)
                  _AccessCard(
                    title: role.name,
                    lines: [
                      if (role.systemRole != null) l10n.systemLabel,
                      l10n.rolePermissions(role.permissions.length),
                    ],
                    actions: [
                      if (roles && role.systemRole == null) ...[
                        (
                          l10n.roleEdit,
                          Icons.edit_outlined,
                          () => _editRole(context, controller, role),
                        ),
                        (
                          l10n.roleDelete,
                          Icons.delete_outline,
                          () => _deleteRole(context, controller, role),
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

  static String _names(OrganizationLocalizations l10n, List<String> names) =>
      names.isEmpty ? l10n.noRoles : l10n.rolesLine(names.join(', '));

  Future<void> _createGroup(
    BuildContext context,
    AccessController controller,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final name = await _askName(context, l10n.groupCreate, '');
    if (name == null || !context.mounted) return;
    await _report(context, controller.createGroup(name), l10n.groupSaved);
  }

  Future<void> _renameGroup(
    BuildContext context,
    AccessController controller,
    GroupSummary group,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final name = await _askName(context, l10n.groupRename, group.name);
    if (name == null || !context.mounted) return;
    await _report(
      context,
      controller.renameGroup(group, name),
      l10n.groupSaved,
    );
  }

  Future<void> _deleteGroup(
    BuildContext context,
    AccessController controller,
    GroupSummary group,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    if (!await _confirm(
      context,
      l10n.groupDelete,
      l10n.groupDeleteMessage(group.name),
    )) {
      return;
    }
    if (!context.mounted) return;
    await _report(context, controller.deleteGroup(group), l10n.groupDeleted);
  }

  Future<void> _setRoles(
    BuildContext context,
    AccessController controller,
    AccessCatalog catalog,
    GroupSummary group,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final picked = await context.showLocalizedDialog<Picked>(
      builder: (dialogContext) => PickDialog(
        title: l10n.groupRoles,
        submitLabel: l10n.groupRoles,
        optionsLabel: l10n.rolesLabel,
        options: catalog.roleOptions,
        selected: group.roleIds,
      ),
    );
    if (picked == null || !context.mounted) return;
    await _report(
      context,
      controller.setGroupRoles(group, picked.ids),
      l10n.groupSaved,
    );
  }

  /// Creates a role, or changes [role] when one is given.
  Future<void> _editRole(
    BuildContext context,
    AccessController controller, [
    RoleSummary? role,
  ]) async {
    final l10n = OrganizationLocalizations.of(context);
    final picked = await context.showLocalizedDialog<Picked>(
      builder: (dialogContext) => PickDialog(
        title: role == null ? l10n.roleCreate : l10n.roleEdit,
        submitLabel: role == null ? l10n.roleCreate : l10n.roleEdit,
        optionsLabel: l10n.permissionsLabel,
        options: _permissionOptions,
        selected: role?.permissions ?? const [],
        textLabel: l10n.nameLabel,
        textKey: 'role-name',
        initialText: role?.name ?? '',
      ),
    );
    if (picked == null || !context.mounted) return;
    await _report(
      context,
      role == null
          ? controller.createRole(picked.text, picked.ids)
          : controller.updateRole(role, picked.text, picked.ids),
      l10n.roleSaved,
    );
  }

  Future<void> _deleteRole(
    BuildContext context,
    AccessController controller,
    RoleSummary role,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    if (!await _confirm(
      context,
      l10n.roleDelete,
      l10n.roleDeleteMessage(role.name),
    )) {
      return;
    }
    if (!context.mounted) return;
    await _report(context, controller.deleteRole(role), l10n.roleDeleted);
  }

  static Future<String?> _askName(
    BuildContext context,
    String title,
    String initial,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final values = await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: title,
        submitLabel: title,
        fields: [
          DialogField(
            key: 'access-name',
            label: l10n.nameLabel,
            initialValue: initial,
          ),
        ],
      ),
    );
    return values?.single;
  }

  static Future<bool> _confirm(
    BuildContext context,
    String title,
    String message,
  ) async =>
      await context.showLocalizedDialog<List<String>>(
        builder: (dialogContext) =>
            FieldsDialog(title: title, message: message, submitLabel: title),
      ) !=
      null;

  static Future<void> _report(
    BuildContext context,
    Future<ActionResult<void>> action,
    String success,
  ) async {
    final result = await action;
    if (context.mounted) showActionResult(context, result, success: success);
  }
}

typedef _Action = (String label, IconData icon, VoidCallback onPressed);

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({
    required this.title,
    required this.actionLabel,
    required this.onAction,
  });

  final String title;
  final String actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.spaceBetween,
    crossAxisAlignment: WrapCrossAlignment.center,
    spacing: AppSpacing.sm,
    runSpacing: AppSpacing.sm,
    children: [
      Text(title, style: Theme.of(context).textTheme.titleMedium),
      if (onAction case final action?)
        AppButton(
          label: actionLabel,
          variant: AppButtonVariant.secondary,
          onPressed: action,
        ),
    ],
  );
}

class _AccessCard extends StatelessWidget {
  const _AccessCard({
    required this.title,
    required this.lines,
    required this.actions,
  });

  final String title;
  final List<String> lines;
  final List<_Action> actions;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.sm),
      child: AppCard(
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: theme.textTheme.titleMedium),
                  for (final line in lines)
                    Padding(
                      padding: const EdgeInsets.only(top: AppSpacing.xs),
                      child: Text(line, style: theme.textTheme.bodySmall),
                    ),
                ],
              ),
            ),
            for (final (label, icon, onPressed) in actions)
              IconButton(
                tooltip: label,
                icon: Icon(icon),
                onPressed: onPressed,
              ),
          ],
        ),
      ),
    );
  }
}
