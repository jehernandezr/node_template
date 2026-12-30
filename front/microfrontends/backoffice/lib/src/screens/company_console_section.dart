import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/company_console_repository.dart';
import '../l10n/backoffice_labels.dart';
import '../l10n/generated/backoffice_localizations.dart';
import '../shared/constants/backoffice_access.dart';
import '../shared/enums/backoffice_enums.dart';
import '../shared/types/backoffice_types.dart';
import 'company_console_controller.dart';
import 'reason_dialog.dart';

/// Company console of one tenant: the company with its status, placement per
/// service, unsettled sagas and billing. A panel the operator's role cannot see
/// is not shown. An operator who may act suspends or reactivates the company
/// and retries, compensates or resolves a saga that waits for a person; a
/// super admin also moves it to another shard group and closes a suspended
/// one for good.
class CompanyConsoleSection extends StatelessWidget {
  /// Console of [tenantId] read from [repository].
  const CompanyConsoleSection({
    super.key,
    required this.repository,
    required this.tenantId,
  });

  /// Data source of the console.
  final CompanyConsoleRepository repository;

  /// Id of the company shown.
  final String tenantId;

  @override
  Widget build(BuildContext context) =>
      ControllerBuilder<CompanyConsoleController>(
        key: ValueKey((repository, tenantId)),
        create: (_) =>
            CompanyConsoleController(repository, tenantId: tenantId)..start(),
        builder: (context, controller) {
          final l10n = BackofficeLocalizations.of(context);
          return AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _Heading(l10n.companyConsoleTitle, large: true),
                AsyncValueView<CompanyConsole>(
                  value: controller.console,
                  errorMessage: l10n.loadError,
                  onRetry: controller.start,
                  data: (console) =>
                      _Panels(console: console, controller: controller),
                ),
              ],
            ),
          );
        },
      );
}

class _Panels extends StatelessWidget {
  const _Panels({required this.console, required this.controller});

  final CompanyConsole console;
  final CompanyConsoleController controller;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final company = console.company;
    final placements = console.placements;
    final sagas = console.sagas;
    final billing = console.billing;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (company != null)
          _CompanyPanel(company: company, controller: controller),
        if (placements != null) ...[
          _Heading(l10n.consolePlacementsTitle),
          for (final placement in placements)
            _Line(_placementLine(l10n, placement)),
        ],
        if (sagas != null) ...[
          _Heading(l10n.consoleSagasTitle),
          ..._sagaLines(l10n, sagas),
        ],
        if (billing != null) ...[
          _Heading(l10n.consoleBillingTitle),
          _Line(_billingLine(l10n, billing)),
        ],
      ],
    );
  }

  String _placementLine(
    BackofficeLocalizations l10n,
    ServicePlacement placement,
  ) {
    if (!placement.available) {
      return l10n.consoleServiceUnavailable(placement.service);
    }
    final region = placement.region;
    if (region == null) return l10n.consoleNoPlacement(placement.service);
    return l10n.consolePlacementLine(
      placement.service,
      region,
      placement.status ?? l10n.consoleUnknownStatus,
      placement.shards.join(', '),
    );
  }

  List<Widget> _sagaLines(
    BackofficeLocalizations l10n,
    List<ServiceSagas> services,
  ) {
    final lines = <Widget>[
      for (final service in services)
        if (!service.available)
          _Line(l10n.consoleServiceUnavailable(service.service))
        else
          for (final saga in service.sagas)
            _SagaTile(service.service, saga, controller),
    ];
    return lines.isEmpty ? [_Line(l10n.consoleNoSagas)] : lines;
  }

  String _billingLine(
    BackofficeLocalizations l10n,
    CompanyBillingPanel billing,
  ) {
    if (!billing.available) return l10n.consoleBillingUnavailable;
    final plan = billing.planName;
    if (plan == null) return l10n.consoleNoSubscription;
    return l10n.consoleBillingLine(
      plan,
      billing.subscriptionStatus ?? l10n.consoleUnknownStatus,
      billing.openInvoices,
    );
  }
}

class _CompanyPanel extends StatelessWidget {
  const _CompanyPanel({required this.company, required this.controller});

  final CompanyProfilePanel company;
  final CompanyConsoleController controller;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final name = company.name;
    final status = company.status;
    if (!company.available || name == null) {
      return _Line(l10n.consoleCompanyUnavailable);
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _Heading(name),
        _Line(
          l10n.consoleCompanyLine(company.slug ?? '', company.region ?? ''),
        ),
        Chip(
          label: Text(
            status == null
                ? l10n.consoleUnknownStatus
                : tenantStatusLabel(l10n, status),
          ),
        ),
        Wrap(
          spacing: AppSpacing.sm,
          children: [
            AccessGate(
              rule: BackofficeAccess.operationsWrite,
              child: _StatusAction(status: status, controller: controller),
            ),
            AccessGate(
              rule: BackofficeAccess.companyLifecycle,
              child: _MoveAction(controller: controller),
            ),
            if (status == TenantStatus.suspended)
              AccessGate(
                rule: BackofficeAccess.companyLifecycle,
                child: _CloseAction(controller: controller),
              ),
          ],
        ),
      ],
    );
  }
}

class _StatusAction extends StatelessWidget {
  const _StatusAction({required this.status, required this.controller});

  final TenantStatus? status;
  final CompanyConsoleController controller;

  @override
  Widget build(BuildContext context) {
    final change = switch (status) {
      TenantStatus.active => CompanyStatusChange.suspend,
      TenantStatus.suspended => CompanyStatusChange.reactivate,
      TenantStatus.provisioning || TenantStatus.deleting || null => null,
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

  final CompanyConsoleController controller;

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

class _CloseAction extends StatelessWidget {
  const _CloseAction({required this.controller});

  final CompanyConsoleController controller;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: AppSpacing.sm),
    child: OutlinedButton(
      key: const Key('company-close'),
      onPressed: controller.isBusy ? null : () => _run(context),
      child: Text(BackofficeLocalizations.of(context).companyClose),
    ),
  );

  Future<void> _run(BuildContext context) async {
    final l10n = BackofficeLocalizations.of(context);
    final reason = await context.showLocalizedDialog<String>(
      builder: (_) =>
          ReasonDialog(title: l10n.companyClose, help: l10n.companyCloseHelp),
    );
    if (reason == null || !context.mounted) return;
    final result = await controller.close(reason);
    if (!context.mounted) return;
    showActionResult(
      context,
      result,
      success: BackofficeLocalizations.of(context).companyCloseStarted,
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

class _SagaTile extends StatelessWidget {
  const _SagaTile(this.service, this.saga, this.controller);

  final String service;
  final CompanySaga saga;
  final CompanyConsoleController controller;

  @override
  Widget build(BuildContext context) {
    final l10n = BackofficeLocalizations.of(context);
    final status = saga.status;
    final error = saga.lastErrorCode;
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l10n.consoleSagaLine(
              service,
              saga.type,
              saga.currentStep,
              saga.attempts,
            ),
          ),
          Chip(
            label: Text(
              status == null
                  ? l10n.consoleUnknownStatus
                  : sagaStatusLabel(l10n, status),
            ),
          ),
          if (error != null)
            Text(
              l10n.consoleSagaError(error),
              style: Theme.of(context).textTheme.bodySmall,
            ),
          AccessGate(
            rule: BackofficeAccess.operationsWrite,
            child: _Interventions(saga: saga, controller: controller),
          ),
        ],
      ),
    );
  }
}

class _Interventions extends StatelessWidget {
  const _Interventions({required this.saga, required this.controller});

  final CompanySaga saga;
  final CompanyConsoleController controller;

  @override
  Widget build(BuildContext context) {
    final actions = switch (saga.status) {
      SagaStatus.requiresIntervention
          when saga.direction == SagaDirection.forward =>
        SagaManualAction.values,
      SagaStatus.requiresIntervention || SagaStatus.compensationFailed =>
        const [SagaManualAction.retryStep, SagaManualAction.markResolved],
      _ => const <SagaManualAction>[],
    };
    if (actions.isEmpty) return const SizedBox.shrink();
    final l10n = BackofficeLocalizations.of(context);
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.xs),
      child: Wrap(
        spacing: AppSpacing.sm,
        runSpacing: AppSpacing.sm,
        children: [
          for (final action in actions)
            OutlinedButton(
              key: Key('console-saga-${saga.id}-${action.name}'),
              onPressed: controller.isBusy ? null : () => _run(context, action),
              child: Text(manualActionLabel(l10n, action)),
            ),
        ],
      ),
    );
  }

  Future<void> _run(BuildContext context, SagaManualAction action) async {
    final reason = await context.showLocalizedDialog<String>(
      builder: (_) => ReasonDialog(
        title: manualActionLabel(BackofficeLocalizations.of(context), action),
      ),
    );
    if (reason == null || !context.mounted) return;
    final result = await controller.intervene(saga.id, action, reason);
    if (!context.mounted) return;
    showActionResult(
      context,
      result,
      success: BackofficeLocalizations.of(context).sagaActionDone,
    );
  }
}

class _Heading extends StatelessWidget {
  const _Heading(this.text, {this.large = false});

  final String text;
  final bool large;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.sm, bottom: AppSpacing.xs),
      child: Semantics(
        header: true,
        child: Text(text, style: large ? theme.titleMedium : theme.titleSmall),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: AppSpacing.xs),
    child: Text(text),
  );
}
