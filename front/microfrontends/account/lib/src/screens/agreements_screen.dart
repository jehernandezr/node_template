import 'package:go_router/go_router.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';
import 'package:utils/utils.dart' show formatDate;

import '../data/account_repository.dart';
import '../l10n/generated/account_localizations.dart';
import '../shared/enums/account_enums.dart';
import '../shared/types/account_types.dart';
import '../shared/utils/account_paths.dart';
import 'agreements_controller.dart';
import 'widgets/account_widgets.dart';

/// Agreements still to accept, and the history of the accepted ones. A code
/// agreement emails a code first and asks for it; one signed with a device
/// only says so; a revocable consent in force can be withdrawn.
class AgreementsScreen extends StatelessWidget {
  /// Agreements screen backed by [repository].
  const AgreementsScreen({super.key, required this.repository});

  /// Source of the agreements.
  final AccountRepository repository;

  @override
  Widget build(BuildContext context) => ControllerBuilder<AgreementsController>(
    create: (context) => AgreementsController(repository)..start(),
    builder: (context, controller) => AppPage(
      title: AccountLocalizations.of(context).agreementsTitle,
      onBack: () => context.go(accountPath(AccountSection.overview)),
      body: AsyncValueView<AgreementsOverview>(
        value: controller.agreements,
        errorMessage: AccountLocalizations.of(context).loadError,
        onRetry: controller.start,
        data: (overview) => _AgreementsList(
          overview: overview,
          busy: controller.isBusy,
          onReview: (agreement) => _review(context, controller, agreement),
          onWithdraw: (acceptance) =>
              _withdraw(context, controller, acceptance),
        ),
      ),
    ),
  );

  Future<void> _review(
    BuildContext context,
    AgreementsController controller,
    Agreement agreement,
  ) async {
    final AgreementCode? code;
    if (agreement.method == AgreementMethod.code) {
      final sent = await controller.sendCode(agreement);
      if (!context.mounted) return;
      if (sent is! ActionSucceeded<String>) {
        _report(context, sent, null);
        return;
      }
      final typed = await context.showLocalizedDialog<String>(
        builder: (dialogContext) => _CodeDialog(agreement: agreement),
      );
      if (typed == null || !context.mounted) return;
      code = (codeId: sent.value, code: typed);
    } else {
      final accepted = await context.showLocalizedDialog<bool>(
        builder: (dialogContext) => _ReviewDialog(agreement: agreement),
      );
      if (accepted != true || !context.mounted) return;
      code = null;
    }
    final result = await controller.accept(agreement, code: code);
    if (context.mounted) {
      _report(
        context,
        result,
        AccountLocalizations.of(context).agreementAccepted,
      );
    }
  }

  Future<void> _withdraw(
    BuildContext context,
    AgreementsController controller,
    AgreementAcceptance acceptance,
  ) async {
    final confirmed = await context.showLocalizedDialog<bool>(
      builder: (dialogContext) => _WithdrawDialog(acceptance: acceptance),
    );
    if (confirmed != true || !context.mounted) return;
    final result = await controller.withdraw(acceptance);
    if (context.mounted) {
      _report(
        context,
        result,
        AccountLocalizations.of(context).agreementWithdrawn,
      );
    }
  }

  static void _report<T>(
    BuildContext context,
    ActionResult<T> result,
    String? success,
  ) => showActionResult(
    context,
    result,
    success: success,
    failure: AccountLocalizations.of(context).actionFailed,
  );
}

class _AgreementsList extends StatelessWidget {
  const _AgreementsList({
    required this.overview,
    required this.busy,
    required this.onReview,
    required this.onWithdraw,
  });

  final AgreementsOverview overview;
  final bool busy;
  final ValueChanged<Agreement> onReview;
  final ValueChanged<AgreementAcceptance> onWithdraw;

  @override
  Widget build(BuildContext context) {
    final l10n = AccountLocalizations.of(context);
    final theme = Theme.of(context);
    String date(DateTime at) => formatDate(at, locale: context.localeTag);
    return ContentColumn(
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.md),
        children: [
          Text(l10n.pendingSection, style: theme.textTheme.titleMedium),
          if (overview.pending.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
              child: EmptyState(
                icon: Icons.check_circle_outline,
                title: l10n.pendingEmptyTitle,
              ),
            ),
          for (final agreement in overview.pending)
            Padding(
              padding: const EdgeInsets.only(top: AppSpacing.sm),
              child: AccountRowCard(
                title: agreement.title,
                details: [
                  l10n.versionLabel(agreement.version),
                  agreement.required ? l10n.requiredLabel : l10n.optionalLabel,
                  if (agreement.forTenant) l10n.forTenantLabel,
                  if (agreement.graceUntil case final grace?)
                    l10n.deadlineLabel(date(grace)),
                  if (agreement.method == AgreementMethod.deviceSignature)
                    l10n.deviceSignatureNotice,
                ],
                trailing: agreement.method == AgreementMethod.deviceSignature
                    ? null
                    : AppButton(
                        label: l10n.reviewAndAccept,
                        onPressed: busy ? null : () => onReview(agreement),
                      ),
              ),
            ),
          const SizedBox(height: AppSpacing.md),
          Text(l10n.acceptedSection, style: theme.textTheme.titleMedium),
          if (overview.accepted.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
              child: Text(l10n.acceptedEmptyMessage),
            ),
          for (final acceptance in overview.accepted)
            Padding(
              padding: const EdgeInsets.only(top: AppSpacing.sm),
              child: AccountRowCard(
                title: acceptance.title,
                details: [
                  l10n.versionLabel(acceptance.version),
                  l10n.acceptedOnLabel(date(acceptance.acceptedAt)),
                  if (acceptance.forTenant) l10n.forTenantLabel,
                  if (acceptance.revokedAt case final at?)
                    l10n.withdrawnOnLabel(date(at)),
                  if (acceptance.evidenceStored) l10n.evidenceStoredLabel,
                ],
                trailing: acceptance.withdrawable
                    ? TextButton(
                        onPressed: busy ? null : () => onWithdraw(acceptance),
                        child: Text(l10n.withdraw),
                      )
                    : null,
              ),
            ),
        ],
      ),
    );
  }
}

class _ReviewDialog extends StatelessWidget {
  const _ReviewDialog({required this.agreement});

  final Agreement agreement;

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(agreement.title),
    content: Text(
      AccountLocalizations.of(context).reviewDialogMessage(agreement.version),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.of(context).pop(false),
        child: Text(AppLocalizations.of(context).actionCancel),
      ),
      AppButton(
        label: AccountLocalizations.of(context).accept,
        onPressed: () => Navigator.of(context).pop(true),
      ),
    ],
  );
}

class _CodeDialog extends StatefulWidget {
  const _CodeDialog({required this.agreement});

  final Agreement agreement;

  @override
  State<_CodeDialog> createState() => _CodeDialogState();
}

class _CodeDialogState extends State<_CodeDialog> {
  final TextEditingController _code = TextEditingController();

  bool get _valid => RegExp(r'^\d{6}$').hasMatch(_code.text.trim());

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AccountLocalizations.of(context);
    return AlertDialog(
      title: Text(widget.agreement.title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l10n.codeDialogMessage(widget.agreement.version)),
          const SizedBox(height: AppSpacing.md),
          TextField(
            key: const Key('agreement-code'),
            controller: _code,
            autofocus: true,
            keyboardType: TextInputType.number,
            decoration: InputDecoration(labelText: l10n.codeLabel),
            onChanged: (_) => setState(() {}),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(AppLocalizations.of(context).actionCancel),
        ),
        AppButton(
          label: l10n.accept,
          onPressed: _valid
              ? () => Navigator.of(context).pop(_code.text.trim())
              : null,
        ),
      ],
    );
  }
}

class _WithdrawDialog extends StatelessWidget {
  const _WithdrawDialog({required this.acceptance});

  final AgreementAcceptance acceptance;

  @override
  Widget build(BuildContext context) {
    final l10n = AccountLocalizations.of(context);
    return AlertDialog(
      title: Text(l10n.withdraw),
      content: Text(l10n.withdrawDialogMessage(acceptance.title)),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(AppLocalizations.of(context).actionCancel),
        ),
        AppButton(
          key: const Key('agreement-withdraw-confirm'),
          label: l10n.withdraw,
          onPressed: () => Navigator.of(context).pop(true),
        ),
      ],
    );
  }
}
