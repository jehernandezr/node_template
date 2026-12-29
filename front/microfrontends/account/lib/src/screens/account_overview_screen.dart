import 'package:go_router/go_router.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/account_repository.dart';
import '../l10n/generated/account_localizations.dart';
import '../shared/constants/account_access.dart';
import '../shared/enums/account_enums.dart';
import '../shared/types/account_types.dart';
import '../shared/utils/account_paths.dart';
import 'account_overview_controller.dart';
import 'step_up_gate.dart';
import 'widgets/account_widgets.dart';

/// Profile summary with its name and email edits, links to the account
/// sections and sign-out. Changing the email asks for a recent second factor.
class AccountOverviewScreen extends StatelessWidget {
  /// Overview of the account backed by [repository].
  const AccountOverviewScreen({
    super.key,
    required this.repository,
    required this.onSignOut,
    required this.requestStepUp,
  });

  /// Source of the profile.
  final AccountRepository repository;

  /// Signs the user out. The shell implements it.
  final Future<void> Function() onSignOut;

  /// The shell's step-up, for the email change.
  final Future<bool> Function() requestStepUp;

  @override
  Widget build(BuildContext context) =>
      ControllerBuilder<AccountOverviewController>(
        create: (context) => AccountOverviewController(
          repository,
          stepUp: StepUpGate.fromContext(
            context,
            rule: AccountAccess.stepUp,
            request: requestStepUp,
          ),
        )..start(),
        builder: (context, controller) => AppPage(
          title: AccountLocalizations.of(context).overviewTitle,
          body: AsyncValueView<AccountProfile>(
            value: controller.profile,
            errorMessage: AccountLocalizations.of(context).loadError,
            onRetry: controller.start,
            data: (profile) => _OverviewList(
              profile: profile,
              busy: controller.isBusy,
              onRename: () => _rename(context, controller, profile),
              onChangeEmail: () => _changeEmail(context, controller),
              onDelete: () => _delete(context, controller),
              onSignOut: onSignOut,
            ),
          ),
        ),
      );

  Future<void> _rename(
    BuildContext context,
    AccountOverviewController controller,
    AccountProfile profile,
  ) async {
    final l10n = AccountLocalizations.of(context);
    final values = await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: l10n.profileRename,
        submitLabel: AppLocalizations.of(dialogContext).actionSave,
        fields: [
          DialogField(
            key: 'profile-name',
            label: l10n.profileNameLabel,
            initialValue: profile.name,
          ),
        ],
      ),
    );
    if (values == null || !context.mounted) return;
    final result = await controller.rename(values.single);
    if (context.mounted) {
      showActionResult(context, result, success: l10n.profileRenamed);
    }
  }

  /// The deletion ends every session of the user, so a started deletion
  /// signs out here too.
  Future<void> _delete(
    BuildContext context,
    AccountOverviewController controller,
  ) async {
    final l10n = AccountLocalizations.of(context);
    final confirmed = await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: l10n.accountDelete,
        message: l10n.accountDeleteMessage,
        submitLabel: l10n.accountDelete,
      ),
    );
    if (confirmed == null || !context.mounted) return;
    final result = await controller.deleteAccount();
    if (!context.mounted) return;
    showActionResult(context, result);
    if (result is ActionSucceeded<void>) await onSignOut();
  }

  /// The address is confirmed with the code emailed to it, so a sent code
  /// opens a second dialog that asks for it.
  Future<void> _changeEmail(
    BuildContext context,
    AccountOverviewController controller,
  ) async {
    final l10n = AccountLocalizations.of(context);
    final email = await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: l10n.emailChange,
        submitLabel: l10n.emailChange,
        fields: [
          DialogField(
            key: 'email-new',
            label: l10n.emailNewLabel,
            keyboardType: TextInputType.emailAddress,
          ),
        ],
      ),
    );
    if (email == null || !context.mounted) return;
    final sent = await controller.requestEmailChange(email.single);
    if (!context.mounted) return;
    if (sent is! ActionSucceeded<void>) {
      showActionResult(context, sent);
      return;
    }
    final code = await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: l10n.emailChange,
        message: l10n.emailCodeMessage(email.single),
        submitLabel: l10n.emailChange,
        fields: [
          DialogField(
            key: 'email-code',
            label: l10n.codeLabel,
            keyboardType: TextInputType.number,
          ),
        ],
      ),
    );
    if (code == null || !context.mounted) return;
    final result = await controller.confirmEmailChange(code.single);
    if (context.mounted) {
      showActionResult(context, result, success: l10n.emailChanged);
    }
  }
}

class _OverviewList extends StatelessWidget {
  const _OverviewList({
    required this.profile,
    required this.busy,
    required this.onRename,
    required this.onChangeEmail,
    required this.onDelete,
    required this.onSignOut,
  });

  final AccountProfile profile;
  final bool busy;
  final VoidCallback onRename;
  final VoidCallback onChangeEmail;
  final VoidCallback onDelete;
  final Future<void> Function() onSignOut;

  @override
  Widget build(BuildContext context) {
    final l10n = AccountLocalizations.of(context);
    return ContentColumn(
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.md),
        children: [
          _ProfileCard(
            profile: profile,
            onRename: busy ? null : onRename,
            onChangeEmail: busy ? null : onChangeEmail,
          ),
          const SizedBox(height: AppSpacing.md),
          Text(
            l10n.manageSection,
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: AppSpacing.sm),
          _SectionLink(
            title: l10n.sessionsTitle,
            message: l10n.sessionsLinkMessage,
            section: AccountSection.sessions,
          ),
          _SectionLink(
            title: l10n.devicesLinkTitle,
            message: l10n.devicesLinkMessage,
            section: AccountSection.devices,
          ),
          _SectionLink(
            title: l10n.securityLinkTitle,
            message: l10n.securityLinkMessage,
            section: AccountSection.security,
          ),
          _SectionLink(
            title: l10n.agreementsLinkTitle,
            message: l10n.agreementsLinkMessage,
            section: AccountSection.agreements,
          ),
          const SizedBox(height: AppSpacing.lg),
          AppButton(
            label: AppLocalizations.of(context).actionSignOut,
            variant: AppButtonVariant.secondary,
            onPressed: () => onSignOut(),
          ),
          const SizedBox(height: AppSpacing.sm),
          AppButton(
            label: l10n.accountDelete,
            variant: AppButtonVariant.danger,
            onPressed: busy ? null : onDelete,
          ),
        ],
      ),
    );
  }
}

class _ProfileCard extends StatelessWidget {
  const _ProfileCard({
    required this.profile,
    required this.onRename,
    required this.onChangeEmail,
  });

  final AccountProfile profile;
  final VoidCallback? onRename;
  final VoidCallback? onChangeEmail;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AccountLocalizations.of(context);
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(profile.name, style: theme.textTheme.titleLarge),
          const SizedBox(height: AppSpacing.sm),
          Text(profile.email),
          const SizedBox(height: AppSpacing.xs),
          Text(
            l10n.organizationLine(profile.tenantName),
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: AppSpacing.md),
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: [
              AppButton(
                label: l10n.profileRename,
                variant: AppButtonVariant.secondary,
                onPressed: onRename,
              ),
              AppButton(
                label: l10n.emailChange,
                variant: AppButtonVariant.secondary,
                onPressed: onChangeEmail,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _SectionLink extends StatelessWidget {
  const _SectionLink({
    required this.title,
    required this.message,
    required this.section,
  });

  final String title;
  final String message;
  final AccountSection section;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.sm),
      child: AccountRowCard(
        title: title,
        subtitle: message,
        trailing: const Icon(Icons.chevron_right),
        onTap: () => context.go(accountPath(section)),
      ),
    );
  }
}
