import 'package:contracts/contracts.dart'
    show CustomerGroup, CustomerPermissionDefinition, CustomerRuleSet;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';
import '../l10n/generated/organization_localizations.dart';
import '../shared/constants/organization_access.dart';
import '../shared/constants/organization_paths.dart';
import '../shared/types/organization_types.dart';
import 'customer_access_controller.dart';
import 'widgets/organization_widgets.dart';

/// Route `/organization/customer-access`: what the customers of the business
/// may do. The permission catalog, the rule sets built from it and the
/// customer groups with the rule sets given to each; a group marked as every
/// customer holds them all. `identity:customer-access:manage` changes them.
class CustomerAccessScreen extends StatelessWidget {
  /// Customer access screen backed by [repository].
  const CustomerAccessScreen({super.key, required this.repository});

  /// Source of the customer access.
  final OrganizationRepository repository;

  @override
  Widget build(
    BuildContext context,
  ) => ControllerBuilder<CustomerAccessController>(
    key: ObjectKey(repository),
    create: (_) => CustomerAccessController(repository)..start(),
    builder: (context, controller) {
      final l10n = OrganizationLocalizations.of(context);
      final manage =
          !controller.isBusy &&
          context.can(OrganizationAccess.manageCustomerAccess);
      return AppPage(
        title: l10n.customerAccessTitle,
        onBack: () => context.go(OrganizationPaths.members),
        body: AsyncValueView<CustomerAccessCatalog>(
          value: controller.catalog,
          errorMessage: l10n.loadError,
          onRetry: controller.start,
          data: (catalog) => ContentColumn(
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.md),
              children: [
                SectionHeader(
                  title: l10n.customerPermissionsLabel,
                  actionLabel: l10n.customerPermissionAdd,
                  onAction: manage
                      ? () => _definePermission(context, controller)
                      : null,
                ),
                for (final permission in catalog.permissions)
                  ItemCard(
                    title: permission.key,
                    lines: [permission.description],
                    actions: [
                      if (manage) ...[
                        (
                          l10n.customerPermissionEdit,
                          Icons.edit_outlined,
                          () => _definePermission(
                            context,
                            controller,
                            permission,
                          ),
                        ),
                        (
                          l10n.customerPermissionDelete,
                          Icons.delete_outline,
                          () => _deletePermission(
                            context,
                            controller,
                            permission,
                          ),
                        ),
                      ],
                    ],
                  ),
                const SizedBox(height: AppSpacing.lg),
                SectionHeader(
                  title: l10n.customerRuleSetsLabel,
                  actionLabel: l10n.customerRuleSetCreate,
                  onAction: manage
                      ? () => _editRuleSet(context, controller, catalog)
                      : null,
                ),
                for (final ruleSet in catalog.ruleSets)
                  ItemCard(
                    title: ruleSet.name,
                    lines: [ruleSet.permissions.join(', ')],
                    actions: [
                      if (manage) ...[
                        (
                          l10n.customerRuleSetEdit,
                          Icons.edit_outlined,
                          () => _editRuleSet(
                            context,
                            controller,
                            catalog,
                            ruleSet,
                          ),
                        ),
                        (
                          l10n.customerRuleSetDelete,
                          Icons.delete_outline,
                          () => _deleteRuleSet(context, controller, ruleSet),
                        ),
                      ],
                    ],
                  ),
                const SizedBox(height: AppSpacing.lg),
                SectionHeader(
                  title: l10n.customerGroupsLabel,
                  actionLabel: l10n.customerGroupCreate,
                  onAction: manage
                      ? () => _createGroup(context, controller)
                      : null,
                ),
                for (final group in catalog.groups)
                  ItemCard(
                    title: group.name,
                    lines: [
                      if (group.everyCustomer) l10n.customerGroupEveryCustomer,
                      l10n.ruleSetsOf(catalog.ruleSetNamesOf(group.id)),
                    ],
                    actions: [
                      if (manage) ...[
                        (
                          l10n.customerGroupRuleSets,
                          Icons.rule_outlined,
                          () =>
                              _setRuleSets(context, controller, catalog, group),
                        ),
                        (
                          l10n.customerGroupDelete,
                          Icons.delete_outline,
                          () => _deleteGroup(context, controller, group),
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

  /// Adds a permission, or changes the description of [permission].
  Future<void> _definePermission(
    BuildContext context,
    CustomerAccessController controller, [
    CustomerPermissionDefinition? permission,
  ]) async {
    final l10n = OrganizationLocalizations.of(context);
    final title = permission == null
        ? l10n.customerPermissionAdd
        : l10n.customerPermissionEdit;
    final values = await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: title,
        submitLabel: title,
        message: permission?.key,
        fields: [
          if (permission == null)
            DialogField(
              key: 'customer-permission-key',
              label: l10n.customerPermissionKeyLabel,
            ),
          DialogField(
            key: 'customer-permission-description',
            label: l10n.customerPermissionDescriptionLabel,
            initialValue: permission?.description ?? '',
          ),
        ],
      ),
    );
    if (values == null || !context.mounted) return;
    await context.report(
      controller.definePermission(permission?.key ?? values.first, values.last),
      l10n.customerPermissionSaved,
    );
  }

  Future<void> _deletePermission(
    BuildContext context,
    CustomerAccessController controller,
    CustomerPermissionDefinition permission,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    if (!await context.confirm(
      l10n.customerPermissionDelete,
      l10n.customerPermissionDeleteMessage(permission.key),
    )) {
      return;
    }
    if (!context.mounted) return;
    await context.report(
      controller.deletePermission(permission),
      l10n.customerPermissionDeleted,
    );
  }

  /// Creates a rule set, or changes [ruleSet] when one is given.
  Future<void> _editRuleSet(
    BuildContext context,
    CustomerAccessController controller,
    CustomerAccessCatalog catalog, [
    CustomerRuleSet? ruleSet,
  ]) async {
    final l10n = OrganizationLocalizations.of(context);
    final title = ruleSet == null
        ? l10n.customerRuleSetCreate
        : l10n.customerRuleSetEdit;
    final picked = await context.showLocalizedDialog<Picked>(
      builder: (dialogContext) => PickDialog(
        title: title,
        submitLabel: title,
        optionsLabel: l10n.customerPermissionsLabel,
        options: catalog.permissionOptions,
        selected: ruleSet?.permissions ?? const [],
        textLabel: l10n.nameLabel,
        textKey: 'rule-set-name',
        initialText: ruleSet?.name ?? '',
      ),
    );
    if (picked == null || !context.mounted) return;
    await context.report(
      controller.saveRuleSet(ruleSet, picked.text, picked.ids),
      l10n.customerRuleSetSaved,
    );
  }

  Future<void> _deleteRuleSet(
    BuildContext context,
    CustomerAccessController controller,
    CustomerRuleSet ruleSet,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    if (!await context.confirm(
      l10n.customerRuleSetDelete,
      l10n.customerRuleSetDeleteMessage(ruleSet.name),
    )) {
      return;
    }
    if (!context.mounted) return;
    await context.report(
      controller.deleteRuleSet(ruleSet),
      l10n.customerRuleSetDeleted,
    );
  }

  Future<void> _createGroup(
    BuildContext context,
    CustomerAccessController controller,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final picked = await context.showLocalizedDialog<Picked>(
      builder: (dialogContext) => PickDialog(
        title: l10n.customerGroupCreate,
        submitLabel: l10n.customerGroupCreate,
        optionsLabel: l10n.customerGroupOptionsLabel,
        options: [(id: _everyCustomer, label: l10n.customerGroupEveryCustomer)],
        textLabel: l10n.nameLabel,
        textKey: 'customer-group-name',
      ),
    );
    if (picked == null || !context.mounted) return;
    await context.report(
      controller.createGroup(
        picked.text,
        everyCustomer: picked.ids.contains(_everyCustomer),
      ),
      l10n.customerGroupSaved,
    );
  }

  Future<void> _setRuleSets(
    BuildContext context,
    CustomerAccessController controller,
    CustomerAccessCatalog catalog,
    CustomerGroup group,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final picked = await context.showLocalizedDialog<Picked>(
      builder: (dialogContext) => PickDialog(
        title: l10n.customerGroupRuleSets,
        submitLabel: l10n.customerGroupRuleSets,
        optionsLabel: l10n.customerRuleSetsLabel,
        options: catalog.ruleSetOptions,
        selected: catalog.ruleSetIdsOf(group.id),
      ),
    );
    if (picked == null || !context.mounted) return;
    await context.report(
      controller.setGroupRuleSets(catalog, group, picked.ids),
      l10n.customerGroupSaved,
    );
  }

  Future<void> _deleteGroup(
    BuildContext context,
    CustomerAccessController controller,
    CustomerGroup group,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    if (!await context.confirm(
      l10n.customerGroupDelete,
      l10n.customerGroupDeleteMessage(group.name),
    )) {
      return;
    }
    if (!context.mounted) return;
    await context.report(
      controller.deleteGroup(group),
      l10n.customerGroupDeleted,
    );
  }

  static const String _everyCustomer = 'every-customer';
}
