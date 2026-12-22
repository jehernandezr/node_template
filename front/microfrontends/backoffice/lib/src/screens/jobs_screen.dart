import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';
import 'package:utils/utils.dart' show formatDateTime;

import '../data/scheduled_jobs_repository.dart';
import '../l10n/generated/backoffice_localizations.dart';
import '../shared/constants/backoffice_access.dart';
import '../shared/constants/backoffice_paths.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'async_sliver.dart';
import 'backoffice_page.dart';
import 'jobs_controller.dart';
import 'reason_dialog.dart';
import 'sliver_gap.dart';

/// Scheduled jobs of every service with their schedule and latest run.
/// Opening a job goes to `/backoffice/jobs/:service/:job` and lists its runs;
/// only `superAdmin` sees the manual run, which asks for a reason.
class JobsScreen extends StatelessWidget {
  /// Jobs screen backed by [repository], opened on [job] of [service] when
  /// both are given.
  const JobsScreen({
    super.key,
    required this.repository,
    this.service,
    this.job,
    this.showSections = true,
  });

  /// Data source of the screen.
  final ScheduledJobsRepository repository;

  /// Service of the selected job.
  final String? service;

  /// Job whose runs are listed, or null to show only the jobs.
  final String? job;

  /// Whether the section navigation shows.
  final bool showSections;

  @override
  Widget build(BuildContext context) => ControllerBuilder<JobsController>(
    create: (_) =>
        JobsController(repository, service: service, job: job)..start(),
    builder: (context, controller) {
      final l10n = BackofficeLocalizations.of(context);
      return BackofficePage(
        title: l10n.jobsTitle,
        subtitle: l10n.jobsSubtitle,
        showSections: showSections,
        slivers: [
          AsyncSliver<List<ServiceJobs>>(
            value: controller.services,
            onRetry: controller.reloadServices,
            data: (services) => services.isEmpty
                ? [
                    SliverToBoxAdapter(
                      child: EmptyState(
                        icon: Icons.schedule_outlined,
                        title: l10n.jobsEmpty,
                      ),
                    ),
                  ]
                : [
                    for (final entry in services) ...[
                      SliverToBoxAdapter(child: _ServiceHeader(entry: entry)),
                      const SliverGap(AppSpacing.sm),
                      SliverList.separated(
                        itemCount: entry.jobs.length,
                        separatorBuilder: (_, _) =>
                            const SizedBox(height: AppSpacing.sm),
                        itemBuilder: (context, index) => _JobTile(
                          service: entry.service,
                          job: entry.jobs[index],
                          isSelected:
                              entry.service == controller.service &&
                              entry.jobs[index].name == controller.job,
                        ),
                      ),
                      const SliverGap(AppSpacing.md),
                    ],
                  ],
          ),
          _JobRuns(controller: controller),
        ],
      );
    },
  );
}

class _ServiceHeader extends StatelessWidget {
  const _ServiceHeader({required this.entry});

  final ServiceJobs entry;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final theme = Theme.of(context);
    final text = !entry.available
        ? l10n.jobsServiceUnavailable(entry.service)
        : entry.jobs.isEmpty
        ? l10n.jobsServiceEmpty(entry.service)
        : entry.service;
    return Semantics(
      header: true,
      child: Text(
        text,
        key: ValueKey('jobs-service-${entry.service}'),
        style: theme.textTheme.titleMedium?.copyWith(
          color: entry.available ? null : theme.colorScheme.error,
        ),
      ),
    );
  }
}

class _JobTile extends StatelessWidget {
  const _JobTile({
    required this.service,
    required this.job,
    required this.isSelected,
  });

  final String service;
  final ScheduledJobSummary job;
  final bool isSelected;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final theme = Theme.of(context);
    final lastRun = job.lastRun;
    final every = job.every;
    return Semantics(
      selected: isSelected,
      child: AppCard(
        key: ValueKey('jobs-job-${job.name}'),
        onTap: () => context.go(BackofficePaths.job(service, job.name)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              job.name,
              style: theme.textTheme.titleSmall?.copyWith(
                fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
              ),
            ),
            Text(
              every != null
                  ? l10n.jobsEveryMinutes(every.inMinutes)
                  : l10n.jobsCron(job.cron ?? ''),
            ),
            Text(
              lastRun == null
                  ? l10n.jobsNeverRan
                  : _lastRunLine(context, l10n, lastRun),
              style: theme.textTheme.bodySmall?.copyWith(
                color: lastRun != null && !lastRun.succeeded
                    ? theme.colorScheme.error
                    : null,
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _lastRunLine(
    BuildContext context,
    BackofficeLocalizations l10n,
    JobRun run,
  ) {
    final at = formatDateTime(run.startedAt, locale: context.localeTag);
    return run.succeeded ? l10n.jobsLastSucceeded(at) : l10n.jobsLastFailed(at);
  }
}

class _JobRuns extends StatelessWidget {
  const _JobRuns({required this.controller});

  final JobsController controller;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final job = controller.job;
    final runs = controller.runs;
    if (job == null || runs == null) {
      return SliverToBoxAdapter(
        child: EmptyState(
          icon: Icons.touch_app_outlined,
          title: l10n.jobsSelectJob,
        ),
      );
    }
    return AsyncSliver<List<JobRun>>(
      value: runs,
      onRetry: controller.reloadRuns,
      data: (list) => [
        SliverToBoxAdapter(
          child: Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.xs,
            crossAxisAlignment: WrapCrossAlignment.center,
            alignment: WrapAlignment.spaceBetween,
            children: [
              Semantics(
                header: true,
                child: Text(
                  l10n.jobsRunsHeading(job),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              AccessGate(
                rule: BackofficeAccess.jobRun,
                child: FilledButton(
                  key: const Key('jobs-run-now'),
                  onPressed: controller.isBusy ? null : () => _runNow(context),
                  child: Text(l10n.jobsRunNow),
                ),
              ),
            ],
          ),
        ),
        const SliverGap(AppSpacing.sm),
        if (list.isEmpty)
          SliverToBoxAdapter(
            child: EmptyState(
              icon: Icons.history_toggle_off,
              title: l10n.jobsRunsEmpty,
            ),
          )
        else
          SliverList.separated(
            itemCount: list.length,
            separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
            itemBuilder: (context, index) => _RunCard(run: list[index]),
          ),
      ],
    );
  }

  Future<void> _runNow(BuildContext context) async {
    final reason = await context.showLocalizedDialog<String>(
      builder: (dialogContext) => ReasonDialog(
        title: BackofficeLocalizations.of(dialogContext).jobsRunNow,
      ),
    );
    if (reason == null || !context.mounted) return;
    final result = await controller.runNow(reason);
    if (!context.mounted) return;
    final l10n = BackofficeLocalizations.of(context);
    showActionResult(
      context,
      result,
      success: switch (result) {
        ActionSucceeded<JobRunStart>(:final value) => switch (value) {
          JobRunStart.started => l10n.jobsRunStarted,
          JobRunStart.alreadyRunning => l10n.jobsRunAlreadyRunning,
          JobRunStart.unknownJob => l10n.jobsRunUnknown,
        },
        ActionFailed<JobRunStart>() || ActionSkipped<JobRunStart>() => null,
      },
    );
  }
}

class _RunCard extends StatelessWidget {
  const _RunCard({required this.run});

  final JobRun run;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final theme = Theme.of(context);
    final error = run.error;
    final locale = context.localeTag;
    return AppCard(
      key: ValueKey('jobs-run-${run.runId}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '${run.succeeded ? l10n.jobsRunSucceeded : l10n.jobsRunFailed}'
            ' · '
            '${run.trigger == JobRunTrigger.manual ? l10n.jobsRunManual : l10n.jobsRunScheduled}',
            style: theme.textTheme.titleSmall?.copyWith(
              color: run.succeeded ? null : theme.colorScheme.error,
            ),
          ),
          Text(
            l10n.jobsRunTimes(
              formatDateTime(run.startedAt, locale: locale),
              formatDateTime(run.finishedAt, locale: locale),
            ),
            style: theme.textTheme.bodySmall,
          ),
          if (run.failedItems > 0)
            Text(l10n.jobsRunFailedItems(run.failedItems)),
          if (error != null) Text(l10n.jobsRunError(error)),
        ],
      ),
    );
  }
}
