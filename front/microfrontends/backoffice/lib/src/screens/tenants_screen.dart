import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';
import 'package:utils/utils.dart' show formatDate;

import '../data/company_console_repository.dart';
import '../l10n/backoffice_labels.dart';
import '../l10n/generated/backoffice_localizations.dart';
import '../shared/constants/backoffice_access.dart';
import '../shared/constants/backoffice_paths.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'async_sliver.dart';
import 'backoffice_page.dart';
import 'enum_filter.dart';
import 'sliver_gap.dart';
import 'tenants_controller.dart';

/// Company list of the region, by slug, with search by name or slug, a status
/// filter and one more page at a time.
class TenantsScreen extends StatelessWidget {
  /// Tenants screen backed by [repository].
  const TenantsScreen({
    super.key,
    required this.repository,
    this.showSections = true,
  });

  /// Data source of the screen.
  final CompanyConsoleRepository repository;

  /// Whether the section navigation shows.
  final bool showSections;

  @override
  Widget build(BuildContext context) => ControllerBuilder<TenantsController>(
    create: (_) => TenantsController(repository)..start(),
    builder: (context, controller) {
      final l10n = BackofficeLocalizations.of(context);
      return BackofficePage(
        title: l10n.tenantsTitle,
        showSections: showSections,
        slivers: [
          if (!showSections) ...[
            SliverToBoxAdapter(
              child: AccessGate(
                rule: BackofficeAccess.operationsRead,
                child: Wrap(
                  spacing: AppSpacing.sm,
                  children: [
                    TextButton.icon(
                      key: const Key('tenants-open-sagas'),
                      onPressed: () => context.go(BackofficePaths.sagas),
                      icon: const Icon(Icons.account_tree_outlined),
                      label: Text(l10n.navSagas),
                    ),
                    TextButton.icon(
                      key: const Key('tenants-open-dlq'),
                      onPressed: () => context.go(BackofficePaths.dlq),
                      icon: const Icon(Icons.inbox_outlined),
                      label: Text(l10n.navDlq),
                    ),
                    TextButton.icon(
                      key: const Key('tenants-open-jobs'),
                      onPressed: () => context.go(BackofficePaths.jobs),
                      icon: const Icon(Icons.schedule_outlined),
                      label: Text(l10n.navJobs),
                    ),
                    TextButton.icon(
                      key: const Key('tenants-open-flags'),
                      onPressed: () => context.go(BackofficePaths.flags),
                      icon: const Icon(Icons.flag_outlined),
                      label: Text(l10n.navFlags),
                    ),
                  ],
                ),
              ),
            ),
            const SliverGap(AppSpacing.sm),
          ],
          SliverToBoxAdapter(
            child: TextField(
              key: const Key('tenant-search'),
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                labelText: l10n.tenantSearchLabel,
                prefixIcon: const Icon(Icons.search),
              ),
              onChanged: controller.search,
            ),
          ),
          const SliverGap(AppSpacing.sm),
          SliverToBoxAdapter(
            child: Wrap(
              spacing: AppSpacing.md,
              runSpacing: AppSpacing.sm,
              children: [
                EnumFilter<TenantStatus>(
                  key: const Key('tenant-status-filter'),
                  label: l10n.filterStatus,
                  allLabel: l10n.filterStatusAll,
                  values: TenantStatus.values,
                  valueLabel: (status) => tenantStatusLabel(l10n, status),
                  value: controller.status,
                  onChanged: controller.filterByStatus,
                ),
              ],
            ),
          ),
          const SliverGap(AppSpacing.md),
          AsyncSliver<CompanyPage>(
            value: controller.companies,
            onRetry: controller.start,
            data: (page) => page.items.isEmpty
                ? [
                    SliverToBoxAdapter(
                      child: EmptyState(
                        icon: Icons.search_off,
                        title: l10n.tenantsEmpty,
                      ),
                    ),
                  ]
                : [
                    if (page.partial)
                      SliverToBoxAdapter(
                        child: Padding(
                          padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                          child: Text(
                            l10n.tenantsPartial,
                            key: const Key('tenant-list-partial'),
                          ),
                        ),
                      ),
                    SliverList.separated(
                      itemCount: page.items.length,
                      separatorBuilder: (_, _) =>
                          const SizedBox(height: AppSpacing.sm),
                      itemBuilder: (context, index) =>
                          _TenantTile(company: page.items[index]),
                    ),
                    if (page.nextCursor != null)
                      SliverToBoxAdapter(
                        child: _LoadMore(controller: controller),
                      ),
                  ],
          ),
        ],
      );
    },
  );
}

class _LoadMore extends StatelessWidget {
  const _LoadMore({required this.controller});

  final TenantsController controller;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.md),
      child: Column(
        children: [
          if (controller.loadMoreFailed)
            Text(
              l10n.tenantsLoadMoreError,
              key: const Key('tenant-list-more-error'),
            ),
          TextButton(
            key: const Key('tenant-list-more'),
            onPressed: controller.loadingMore ? null : controller.loadMore,
            child: Text(l10n.tenantsLoadMore),
          ),
        ],
      ),
    );
  }
}

class _TenantTile extends StatelessWidget {
  const _TenantTile({required this.company});

  final CompanySummary company;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final theme = Theme.of(context);
    return AppCard(
      onTap: () => context.go(BackofficePaths.tenant(company.id)),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(company.name, style: theme.textTheme.titleMedium),
                MetaLine(
                  parts: [
                    company.slug,
                    company.region,
                    formatDate(company.createdAt, locale: context.localeTag),
                  ],
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.sm),
          Chip(label: Text(tenantStatusLabel(l10n, company.status))),
        ],
      ),
    );
  }
}
