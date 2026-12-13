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

/// Company console of one tenant: placement per service, unsettled sagas and
/// billing. A panel the operator's role cannot see is not shown. An operator
/// who may act retries, compensates or resolves a saga that waits for a person.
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
    final placements = console.placements;
    final sagas = console.sagas;
    final billing = console.billing;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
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
