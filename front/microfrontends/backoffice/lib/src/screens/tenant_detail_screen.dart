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
/// and the audit timeline.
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
          AccessGate(
            rule: BackofficeAccess.operationsWrite,
            child: _StatusAction(tenant: tenant, controller: controller),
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

class _Fact extends StatelessWidget {
  const _Fact(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: AppSpacing.xs),
    child: Text(text),
  );
}
