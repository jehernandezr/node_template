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
import 'long_jobs_controller.dart';
import 'reason_dialog.dart';
import 'sliver_gap.dart';

/// Long jobs of one service, chosen at the top, with their state and
/// progress. Opening a service goes to `/backoffice/long-jobs/:service`; only
/// `superAdmin` cancels a queued or running job, with a reason.
class LongJobsScreen extends StatelessWidget {
  /// Long jobs screen backed by [repository], showing [service] when given.
  const LongJobsScreen({
    super.key,
    required this.repository,
    this.service,
    this.showSections = true,
  });

  /// Data source of the screen.
  final ScheduledJobsRepository repository;

  /// Service whose long jobs are listed, or null to only choose one.
  final String? service;

  /// Whether the section navigation shows.
  final bool showSections;

  @override
  Widget build(BuildContext context) => ControllerBuilder<LongJobsController>(
    create: (_) => LongJobsController(repository, service: service)..start(),
    builder: (context, controller) {
      final l10n = BackofficeLocalizations.of(context);
      final jobs = controller.jobs;
      return BackofficePage(
        title: l10n.longJobsTitle,
        subtitle: l10n.longJobsSubtitle,
        showSections: showSections,
        slivers: [
          SliverToBoxAdapter(child: _ServicePicker(selected: service)),
          const SliverGap(AppSpacing.md),
          if (jobs == null)
            SliverToBoxAdapter(
              child: EmptyState(
                icon: Icons.touch_app_outlined,
                title: l10n.longJobsSelectService,
              ),
            )
          else
            AsyncSliver<List<LongJobSummary>>(
              value: jobs,
              onRetry: controller.reload,
              data: (list) => [
                if (list.isEmpty)
                  SliverToBoxAdapter(
                    child: EmptyState(
                      icon: Icons.hourglass_empty,
                      title: l10n.longJobsEmpty,
                    ),
                  )
                else
                  SliverList.separated(
                    itemCount: list.length,
                    separatorBuilder: (_, _) =>
                        const SizedBox(height: AppSpacing.sm),
                    itemBuilder: (context, index) => _LongJobCard(
                      job: list[index],
                      canCancel: !controller.isBusy,
                      onCancel: (job) => _cancel(context, controller, job),
                    ),
                  ),
              ],
            ),
        ],
      );
    },
  );

  Future<void> _cancel(
    BuildContext context,
    LongJobsController controller,
    LongJobSummary job,
  ) async {
    final reason = await context.showLocalizedDialog<String>(
      builder: (dialogContext) => ReasonDialog(
        title: BackofficeLocalizations.of(dialogContext).longJobsCancel,
      ),
    );
    if (reason == null || !context.mounted) return;
    final result = await controller.cancel(job.jobId, reason);
    if (!context.mounted) return;
    final l10n = BackofficeLocalizations.of(context);
    showActionResult(
      context,
      result,
      success: switch (result) {
        ActionSucceeded<bool>(:final value) =>
          value ? l10n.longJobsCancelled : l10n.longJobsAlreadyFinished,
        ActionFailed<bool>() || ActionSkipped<bool>() => null,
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
    label: BackofficeLocalizations.of(context).longJobsServicesLabel,
    child: Wrap(
      spacing: AppSpacing.sm,
      runSpacing: AppSpacing.xs,
      children: [
        for (final service in ScheduledJobsRepository.longJobServices)
          ChoiceChip(
            key: Key('long-jobs-service-$service'),
            label: Text(service),
            selected: service == selected,
            onSelected: (_) =>
                context.go(BackofficePaths.serviceLongJobs(service)),
          ),
      ],
    ),
  );
}

class _LongJobCard extends StatelessWidget {
  const _LongJobCard({
    required this.job,
    required this.canCancel,
    required this.onCancel,
  });

  final LongJobSummary job;
  final bool canCancel;
  final ValueChanged<LongJobSummary> onCancel;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final theme = Theme.of(context);
    final locale = context.localeTag;
    final total = job.total;
    final key = job.key;
    final error = job.lastError;
    final finishedAt = job.finishedAt;
    return AppCard(
      key: ValueKey('long-jobs-job-${job.jobId}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l10n.longJobsHeading(job.kind, _state(l10n, job.state)),
            style: theme.textTheme.titleSmall?.copyWith(
              color: job.state == LongJobProgressState.failed
                  ? theme.colorScheme.error
                  : null,
            ),
          ),
          if (key != null) Text(l10n.longJobsKey(key)),
          Text(
            total == null
                ? l10n.longJobsDone(job.done)
                : l10n.longJobsProgress(job.done, total),
          ),
          if (total != null && total > 0 && job.isOpen)
            LinearProgressIndicator(value: job.done / total),
          Text(
            finishedAt == null
                ? l10n.longJobsQueuedAt(
                    formatDateTime(job.createdAt, locale: locale),
                  )
                : l10n.longJobsTimes(
                    formatDateTime(job.createdAt, locale: locale),
                    formatDateTime(finishedAt, locale: locale),
                  ),
            style: theme.textTheme.bodySmall,
          ),
          Text(l10n.longJobsAttempts(job.attempts)),
          if (job.cancelRequested) Text(l10n.longJobsCancelRequested),
          if (error != null) Text(l10n.longJobsError(error)),
          if (job.isOpen && !job.cancelRequested)
            AccessGate(
              rule: BackofficeAccess.longJobCancel,
              child: TextButton(
                key: ValueKey('long-jobs-cancel-${job.jobId}'),
                onPressed: canCancel ? () => onCancel(job) : null,
                child: Text(l10n.longJobsCancel),
              ),
            ),
        ],
      ),
    );
  }

  static String _state(
    BackofficeLocalizations l10n,
    LongJobProgressState state,
  ) => switch (state) {
    LongJobProgressState.queued => l10n.longJobsQueued,
    LongJobProgressState.running => l10n.longJobsRunning,
    LongJobProgressState.succeeded => l10n.longJobsSucceeded,
    LongJobProgressState.failed => l10n.longJobsFailed,
    LongJobProgressState.cancelled => l10n.longJobsCancelledState,
  };
}
