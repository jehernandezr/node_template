import 'package:go_router/go_router.dart';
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
  /// Agreements screen backed by [repository], handing documents to
  /// [saver].
  const AgreementsScreen({
    super.key,
    required this.repository,
    this.saver = const PlatformFileSaver(),
  });

  /// Source of the agreements.
  final AccountRepository repository;

  /// Where an agreement document or evidence goes.
  final FileSaver saver;

  @override
  Widget build(BuildContext context) => ControllerBuilder<AgreementsController>(
    create: (context) =>
        AgreementsController(repository, saver: saver)..start(),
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
          onOpenFile: (fileId) => _openFile(context, controller, fileId),
        ),
      ),
    ),
  );

  Future<void> _openFile(
    BuildContext context,
    AgreementsController controller,
    String fileId,
  ) async {
    final result = await controller.openFile(fileId);
    if (!context.mounted) return;
    final copied =
        result is ActionSucceeded<SaveOutcome> &&
        result.value == SaveOutcome.copied;
    _report(
      context,
      result,
      copied ? AccountLocalizations.of(context).linkCopied : null,
    );
  }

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
      final typed = await context.showLocalizedDialog<List<String>>(
        builder: (dialogContext) => _codeDialog(dialogContext, agreement),
      );
      if (typed == null || !context.mounted) return;
      code = (codeId: sent.value, code: typed.single);
    } else {
      final accepted = await context.showLocalizedDialog<List<String>>(
        builder: (dialogContext) => FieldsDialog(
          title: agreement.title,
          message: AccountLocalizations.of(dialogContext)
              .reviewDialogMessage(agreement.version),
          submitLabel: AccountLocalizations.of(dialogContext).accept,
        ),
      );
      if (accepted == null || !context.mounted) return;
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
    final confirmed = await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) {
        final l10n = AccountLocalizations.of(dialogContext);
        return FieldsDialog(
          title: l10n.withdraw,
          message: l10n.withdrawDialogMessage(acceptance.title),
          submitLabel: l10n.withdraw,
        );
      },
    );
    if (confirmed == null || !context.mounted) return;
    final result = await controller.withdraw(acceptance);
    if (context.mounted) {
      _report(
        context,
        result,
        AccountLocalizations.of(context).agreementWithdrawn,
      );
    }
  }

  static Widget _codeDialog(BuildContext context, Agreement agreement) {
    final l10n = AccountLocalizations.of(context);
    return FieldsDialog(
      title: agreement.title,
      message: l10n.codeDialogMessage(agreement.version),
      submitLabel: l10n.accept,
      fields: [
        DialogField(
          key: 'agreement-code',
          label: l10n.codeLabel,
          keyboardType: TextInputType.number,
          isValid: _isCode,
        ),
      ],
    );
  }

  static bool _isCode(String value) => RegExp(r'^\d{6}$').hasMatch(value);

  static void _report<T>(
    BuildContext context,
    ActionResult<T> result,
    String? success,
  ) => showActionResult(context, result, success: success);
}

class _AgreementsList extends StatelessWidget {
  const _AgreementsList({
    required this.overview,
    required this.busy,
    required this.onReview,
    required this.onWithdraw,
    required this.onOpenFile,
  });

  final AgreementsOverview overview;
  final bool busy;
  final ValueChanged<Agreement> onReview;
  final ValueChanged<AgreementAcceptance> onWithdraw;
  final ValueChanged<String> onOpenFile;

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
                trailing: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  spacing: AppSpacing.xs,
                  children: [
                    if (agreement.fileId case final fileId?)
                      TextButton(
                        onPressed: busy ? null : () => onOpenFile(fileId),
                        child: Text(l10n.readDocument),
                      ),
                    if (agreement.method != AgreementMethod.deviceSignature)
                      AppButton(
                        label: l10n.reviewAndAccept,
                        onPressed: busy ? null : () => onReview(agreement),
                      ),
                  ],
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
                ],
                trailing: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  spacing: AppSpacing.xs,
                  children: [
                    if (acceptance.evidenceFileId case final fileId?)
                      TextButton(
                        onPressed: busy ? null : () => onOpenFile(fileId),
                        child: Text(l10n.downloadEvidence),
                      ),
                    if (acceptance.withdrawable)
                      TextButton(
                        onPressed: busy ? null : () => onWithdraw(acceptance),
                        child: Text(l10n.withdraw),
                      ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
