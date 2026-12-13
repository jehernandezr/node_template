import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/backoffice_repository.dart';
import '../data/company_console_repository.dart';
import '../l10n/backoffice_labels.dart';
import '../l10n/generated/backoffice_localizations.dart';
import '../shared/constants/backoffice_access.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'async_sliver.dart';
import 'audit_timeline.dart';
import 'backoffice_page.dart';
import 'company_console_section.dart';
import 'reason_dialog.dart';
import 'sliver_gap.dart';
import 'tenant_detail_controller.dart';

/// Tenant detail: plan, region, shard group, users count, the company console
/// and the audit timeline. An operator suspends or reactivates the tenant, and
/// a super admin moves it to another shard group.
class TenantDetailScreen extends StatelessWidget {
  /// Detail of one tenant with its audit.
  const TenantDetailScreen({
    super.key,
    required this.repository,
    required this.consoleRepository,
    required this.tenantId,
  });

  /// Data source of the screen.
  final BackofficeRepository repository;

  /// Data source of the company console.
  final CompanyConsoleRepository consoleRepository;

  /// Id of the tenant shown.
  final String tenantId;

  @override
  Widget build(BuildContext context) =>
      ControllerBuilder<TenantDetailController>(
        key: ValueKey((repository, tenantId)),
        create: (_) => TenantDetailController(
          repository,
          consoleRepository,
          tenantId: tenantId,
        )..start(),
        builder: (context, controller) {
          final l10n = BackofficeLocalizations.of(context);
          return BackofficePage(
            title: l10n.tenantDetailTitle,
            slivers: [
              AsyncSliver<TenantWithAudit>(
                value: controller.detail,
                onRetry: controller.start,
                data: (data) {
                  final tenant = data.tenant;
                  if (tenant == null) {
                    return [
                      SliverToBoxAdapter(
                        child: EmptyState(
                          icon: Icons.business_outlined,
                          title: l10n.notFound,
                        ),
                      ),
                    ];
                  }
                  return [
                    SliverToBoxAdapter(
                      child: _TenantSummary(
                        tenant: tenant,
                        controller: controller,
                      ),
                    ),
                    const SliverGap(AppSpacing.lg),
                    SliverToBoxAdapter(
                      child: CompanyConsoleSection(
                        repository: consoleRepository,
                        tenantId: tenant.id,
                      ),
                    ),
                    const SliverGap(AppSpacing.lg),
                    SliverToBoxAdapter(
                      child: Semantics(
                        header: true,
                        child: Text(
                          l10n.auditTitle,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                      ),
                    ),
                    const SliverGap(AppSpacing.sm),
                    AuditTimeline(entries: data.audit),
                  ];
                },
              ),
            ],
          );
        },
      );
}

class _TenantSummary extends StatelessWidget {
  const _TenantSummary({required this.tenant, required this.controller});

  final Tenant tenant;
  final TenantDetailController controller;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final theme = Theme.of(context);
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(tenant.name, style: theme.textTheme.titleLarge),
          Text(tenant.id, style: theme.textTheme.bodySmall),
          const SizedBox(height: AppSpacing.sm),
          Chip(label: Text(tenantStatusLabel(l10n, tenant.status))),
          const SizedBox(height: AppSpacing.sm),
          _Fact(l10n.tenantPlanLine(tenant.plan)),
          _Fact(l10n.tenantRegionLine(regionLabel(l10n, tenant.region))),
          _Fact(l10n.tenantShardGroupLine(tenant.shardGroup)),
          _Fact(l10n.tenantUsersLine(tenant.usersCount)),
          Wrap(
            spacing: AppSpacing.sm,
            children: [
              AccessGate(
                rule: BackofficeAccess.operationsWrite,
                child: _StatusAction(tenant: tenant, controller: controller),
              ),
              AccessGate(
                rule: BackofficeAccess.companyMove,
                child: _MoveAction(controller: controller),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _StatusAction extends StatelessWidget {
  const _StatusAction({required this.tenant, required this.controller});

  final Tenant tenant;
  final TenantDetailController controller;

  @override
  Widget build(BuildContext context) {
    final change = switch (tenant.status) {
      TenantStatus.active => CompanyStatusChange.suspend,
      TenantStatus.suspended => CompanyStatusChange.reactivate,
      TenantStatus.provisioning || TenantStatus.deleting => null,
    };
    if (change == null) return const SizedBox.shrink();
    final label = companyStatusChangeLabel(
      BackofficeLocalizations.of(context),
      change,
    );
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.sm),
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: OutlinedButton(
          key: Key('company-${change.name}'),
          onPressed: controller.isBusy
              ? null
              : () => _run(context, change, label),
          child: Text(label),
        ),
      ),
    );
  }

  Future<void> _run(
    BuildContext context,
    CompanyStatusChange change,
    String label,
  ) async {
    final reason = await context.showLocalizedDialog<String>(
      builder: (_) => ReasonDialog(title: label),
    );
    if (reason == null || !context.mounted) return;
    final result = await controller.changeStatus(change, reason);
    if (!context.mounted) return;
    showActionResult(
      context,
      result,
      success: BackofficeLocalizations.of(context).companyStatusChanged,
    );
  }
}

class _MoveAction extends StatelessWidget {
  const _MoveAction({required this.controller});

  final TenantDetailController controller;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: AppSpacing.sm),
    child: OutlinedButton(
      key: const Key('company-move'),
      onPressed: controller.isBusy ? null : () => _run(context),
      child: Text(BackofficeLocalizations.of(context).companyMove),
    ),
  );

  Future<void> _run(BuildContext context) async {
    final targets = await controller.moveTargets();
    if (!context.mounted) return;
    if (targets is! ActionSucceeded<List<CompanyMoveTarget>>) {
      showActionResult(context, targets);
      return;
    }
    final choice = await context.showLocalizedDialog<(String, String)>(
      builder: (_) => _MoveDialog(targets: targets.value),
    );
    if (choice == null || !context.mounted) return;
    final result = await controller.move(choice.$1, choice.$2);
    if (!context.mounted) return;
    showActionResult(
      context,
      result,
      success: BackofficeLocalizations.of(context).companyMoveStarted,
    );
  }
}

class _MoveDialog extends StatefulWidget {
  const _MoveDialog({required this.targets});

  final List<CompanyMoveTarget> targets;

  @override
  State<_MoveDialog> createState() => _MoveDialogState();
}

class _MoveDialogState extends State<_MoveDialog> {
  final TextEditingController _reason = TextEditingController();
  String? _group;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final shared = AppLocalizations.of(context);
    final reason = _reason.text.trim();
    final group = _group;
    return AlertDialog(
      title: Text(l10n.companyMove),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (widget.targets.isEmpty)
            Text(l10n.companyMoveNoTargets)
          else ...[
            DropdownButtonFormField<String>(
              key: const Key('move-target'),
              initialValue: group,
              decoration: InputDecoration(labelText: l10n.companyMoveTarget),
              items: [
                for (final target in widget.targets)
                  DropdownMenuItem(
                    value: target.group,
                    child: Text(
                      l10n.companyMoveTargetOption(target.group, target.region),
                    ),
                  ),
              ],
              onChanged: (value) => setState(() => _group = value),
            ),
            const SizedBox(height: AppSpacing.md),
            Text(l10n.reasonHelp),
            const SizedBox(height: AppSpacing.sm),
            TextField(
              key: const Key('reason-field'),
              controller: _reason,
              minLines: 2,
              maxLines: 4,
              decoration: InputDecoration(labelText: l10n.reasonLabel),
              onChanged: (_) => setState(() {}),
            ),
          ],
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(shared.actionCancel),
        ),
        FilledButton(
          key: const Key('move-confirm'),
          onPressed: group == null || reason.isEmpty
              ? null
              : () => Navigator.of(context).pop((group, reason)),
          child: Text(shared.confirm),
        ),
      ],
    );
  }
}

class _Fact extends StatelessWidget {
  const _Fact(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: AppSpacing.xs),
    child: Text(text),
  );
}
