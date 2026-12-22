import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/feature_flags_repository.dart';
import '../l10n/generated/backoffice_localizations.dart';
import '../shared/constants/backoffice_access.dart';
import '../shared/constants/backoffice_paths.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'async_sliver.dart';
import 'backoffice_page.dart';
import 'flag_rule_dialog.dart';
import 'flags_controller.dart';
import 'reason_dialog.dart';
import 'sliver_gap.dart';

/// Feature flag rules of one service, chosen at the top. Opening a service
/// goes to `/backoffice/flags/:service`; only `superAdmin` stores a rule or
/// removes a stored one, with a reason, and only in a service that keeps its
/// rules in the database.
class FlagsScreen extends StatelessWidget {
  /// Flags screen backed by [repository], showing [service] when given.
  const FlagsScreen({
    super.key,
    required this.repository,
    this.service,
    this.showSections = true,
  });

  /// Data source of the screen.
  final FeatureFlagsRepository repository;

  /// Service whose rules are listed, or null to only choose one.
  final String? service;

  /// Whether the section navigation shows.
  final bool showSections;

  @override
  Widget build(BuildContext context) => ControllerBuilder<FlagsController>(
    create: (_) => FlagsController(repository, service: service)..start(),
    builder: (context, controller) {
      final l10n = BackofficeLocalizations.of(context);
      final flags = controller.flags;
      return BackofficePage(
        title: l10n.flagsTitle,
        subtitle: l10n.flagsSubtitle,
        showSections: showSections,
        slivers: [
          SliverToBoxAdapter(child: _ServicePicker(selected: service)),
          const SliverGap(AppSpacing.md),
          if (flags == null)
            SliverToBoxAdapter(
              child: EmptyState(
                icon: Icons.touch_app_outlined,
                title: l10n.flagsSelectService,
              ),
            )
          else
            AsyncSliver<ServiceFlags>(
              value: flags,
              onRetry: controller.reload,
              data: (data) => _rules(context, controller, data),
            ),
        ],
      );
    },
  );

  List<Widget> _rules(
    BuildContext context,
    FlagsController controller,
    ServiceFlags data,
  ) {
    final l10n = BackofficeLocalizations.of(context);
    return [
      SliverToBoxAdapter(
        child: Wrap(
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.xs,
          crossAxisAlignment: WrapCrossAlignment.center,
          alignment: WrapAlignment.spaceBetween,
          children: [
            Text(
              data.editable ? l10n.flagsEditable : l10n.flagsReadOnly,
              key: const Key('flags-mode'),
            ),
            if (data.editable)
              AccessGate(
                rule: BackofficeAccess.flagChange,
                child: FilledButton(
                  key: const Key('flags-new'),
                  onPressed: controller.isBusy
                      ? null
                      : () => _edit(context, controller, null),
                  child: Text(l10n.flagsNew),
                ),
              ),
          ],
        ),
      ),
      const SliverGap(AppSpacing.sm),
      if (data.flags.isEmpty)
        SliverToBoxAdapter(
          child: EmptyState(icon: Icons.flag_outlined, title: l10n.flagsEmpty),
        )
      else
        SliverList.separated(
          itemCount: data.flags.length,
          separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
          itemBuilder: (context, index) => _RuleCard(
            rule: data.flags[index],
            editable: data.editable && !controller.isBusy,
            onEdit: (rule) => _edit(context, controller, rule),
            onRemove: (rule) => _remove(context, controller, rule),
          ),
        ),
    ];
  }

  Future<void> _edit(
    BuildContext context,
    FlagsController controller,
    FlagRuleView? rule,
  ) async {
    final answer = await context.showLocalizedDialog<(FlagRuleView, String)>(
      builder: (_) => FlagRuleDialog(initial: rule),
    );
    if (answer == null || !context.mounted) return;
    final (edited, reason) = answer;
    final result = await controller.save(edited, reason);
    if (context.mounted) _report(context, result);
  }

  Future<void> _remove(
    BuildContext context,
    FlagsController controller,
    FlagRuleView rule,
  ) async {
    final reason = await context.showLocalizedDialog<String>(
      builder: (dialogContext) => ReasonDialog(
        title: BackofficeLocalizations.of(dialogContext).flagsRemove,
      ),
    );
    if (reason == null || !context.mounted) return;
    final result = await controller.remove(rule.flag, reason);
    if (context.mounted) _report(context, result);
  }

  static void _report(BuildContext context, ActionResult<FlagChange> result) {
    final l10n = BackofficeLocalizations.of(context);
    showActionResult(
      context,
      result,
      success: switch (result) {
        ActionSucceeded<FlagChange>(:final value) => switch (value) {
          FlagChange.saved => l10n.flagsSaved,
          FlagChange.removed => l10n.flagsRemoved,
          FlagChange.notFound => l10n.flagsNotFound,
          FlagChange.readOnly => l10n.flagsReadOnly,
          FlagChange.limitReached => l10n.flagsLimitReached,
        },
        ActionFailed<FlagChange>() || ActionSkipped<FlagChange>() => null,
      },
    );
  }
}

class _ServicePicker extends StatelessWidget {
  const _ServicePicker({required this.selected});

  final String? selected;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    label: BackofficeLocalizations.of(context).flagsServicesLabel,
    child: Wrap(
      spacing: AppSpacing.sm,
      runSpacing: AppSpacing.xs,
      children: [
        for (final service in FeatureFlagsRepository.services)
          ChoiceChip(
            key: Key('flags-service-$service'),
            label: Text(service),
            selected: service == selected,
            onSelected: (_) =>
                context.go(BackofficePaths.serviceFlags(service)),
          ),
      ],
    ),
  );
}

class _RuleCard extends StatelessWidget {
  const _RuleCard({
    required this.rule,
    required this.editable,
    required this.onEdit,
    required this.onRemove,
  });

  final FlagRuleView rule;
  final bool editable;
  final ValueChanged<FlagRuleView> onEdit;
  final ValueChanged<FlagRuleView> onRemove;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final theme = Theme.of(context);
    final variant = rule.variant;
    final targets = [
      if (rule.tenants.isNotEmpty) l10n.flagsTenants(rule.tenants.join(', ')),
      if (rule.users.isNotEmpty) l10n.flagsUsers(rule.users.join(', ')),
      if (rule.plans.isNotEmpty) l10n.flagsPlans(rule.plans.join(', ')),
      if (rule.groups.isNotEmpty) l10n.flagsGroups(rule.groups.join(', ')),
    ];
    return AppCard(
      key: ValueKey('flags-rule-${rule.flag}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l10n.flagsRuleTitle(
              rule.flag,
              rule.enabled ? l10n.flagsOn : l10n.flagsOff,
            ),
            style: theme.textTheme.titleSmall,
          ),
          Text(
            l10n.flagsRuleDetail(
              l10n.flagsRollout(rule.rolloutPercent),
              rule.stored ? l10n.flagsStored : l10n.flagsConfigured,
            ),
            style: theme.textTheme.bodySmall,
          ),
          for (final line in targets) Text(line),
          if (variant != null) Text(l10n.flagsVariant(variant)),
          if (editable)
            AccessGate(
              rule: BackofficeAccess.flagChange,
              child: Wrap(
                spacing: AppSpacing.sm,
                children: [
                  TextButton(
                    key: ValueKey('flags-edit-${rule.flag}'),
                    onPressed: () => onEdit(rule),
                    child: Text(l10n.flagsEdit),
                  ),
                  if (rule.stored)
                    TextButton(
                      key: ValueKey('flags-remove-${rule.flag}'),
                      onPressed: () => onRemove(rule),
                      child: Text(l10n.flagsRemove),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
