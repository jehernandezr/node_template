import 'package:contracts/contracts.dart'
    show
        ApiKeyEnvironment,
        ApiKeyStatus,
        CreatedApiKey,
        ServiceAccountStatus,
        ServiceAccountSummary;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';
import 'package:utils/utils.dart' show formatDate;

import '../data/organization_repository.dart';
import '../l10n/generated/organization_localizations.dart';
import '../shared/constants/organization_access.dart';
import '../shared/constants/organization_paths.dart';
import '../shared/types/organization_types.dart';
import 'service_accounts_controller.dart';
import 'widgets/organization_widgets.dart';

/// Route `/organization/service-accounts`: the service accounts with their
/// permissions and API keys. `identity:api-keys:manage` creates, rotates
/// and revokes the keys; a new secret is shown once.
class ServiceAccountsScreen extends StatelessWidget {
  /// Service accounts screen backed by [repository].
  const ServiceAccountsScreen({
    super.key,
    required this.repository,
    required this.requestStepUp,
  });

  /// Source of the accounts and keys.
  final OrganizationRepository repository;

  /// The shell's step-up, for every change but a deletion.
  final Future<bool> Function() requestStepUp;

  @override
  Widget build(BuildContext context) =>
      ControllerBuilder<ServiceAccountsController>(
        key: ObjectKey(repository),
        create: (context) => ServiceAccountsController(
          repository,
          stepUp: StepUpGate.fromContext(
            context,
            rule: OrganizationAccess.stepUp,
            request: requestStepUp,
          ),
        )..start(),
        builder: (context, controller) {
          final l10n = OrganizationLocalizations.of(context);
          final idle = !controller.isBusy;
          final keys = idle && context.can(OrganizationAccess.apiKeys);
          return AppPage(
            title: l10n.serviceAccountsTitle,
            onBack: () => context.go(OrganizationPaths.members),
            body: AsyncValueView<List<ServiceAccountKeys>>(
              value: controller.accounts,
              errorMessage: l10n.loadError,
              onRetry: controller.start,
              data: (accounts) => ContentColumn(
                child: ListView(
                  padding: const EdgeInsets.all(AppSpacing.md),
                  children: [
                    SectionHeader(
                      title: l10n.serviceAccountsTitle,
                      actionLabel: l10n.accountCreate,
                      onAction: idle
                          ? () => _editAccount(context, controller)
                          : null,
                    ),
                    if (accounts.isEmpty)
                      Padding(
                        padding: const EdgeInsetsDirectional.only(
                          top: AppSpacing.md,
                        ),
                        child: Text(l10n.accountsEmpty),
                      ),
                    for (final (:account, keys: accountKeys) in accounts) ...[
                      ItemCard(
                        title: account.name,
                        lines: [
                          if (account.status == ServiceAccountStatus.disabled)
                            l10n.accountDisabled,
                          l10n.rolePermissions(account.permissions.length),
                        ],
                        actions: [
                          if (keys) ...[
                            (
                              l10n.keyCreateLive,
                              Icons.key_outlined,
                              () => _showSecret(
                                context,
                                controller.createKey(
                                  account,
                                  ApiKeyEnvironment.live,
                                ),
                              ),
                            ),
                            (
                              l10n.keyCreateTest,
                              Icons.science_outlined,
                              () => _showSecret(
                                context,
                                controller.createKey(
                                  account,
                                  ApiKeyEnvironment.test,
                                ),
                              ),
                            ),
                          ],
                          if (idle) ...[
                            (
                              l10n.accountEdit,
                              Icons.edit_outlined,
                              () => _editAccount(context, controller, account),
                            ),
                            (
                              l10n.accountDelete,
                              Icons.delete_outline,
                              () =>
                                  _deleteAccount(context, controller, account),
                            ),
                          ],
                        ],
                      ),
                      for (final key in accountKeys)
                        ItemCard(
                          indent: AppSpacing.lg,
                          title: key.prefix,
                          lines: [
                            l10n.keyLine(key.environment.name, key.status.name),
                            if (key.lastUsedAt case final used?)
                              l10n.keyLastUsed(
                                formatDate(used, locale: context.localeTag),
                              ),
                          ],
                          actions: [
                            if (keys && key.status == ApiKeyStatus.active)
                              (
                                l10n.keyRotate,
                                Icons.autorenew,
                                () => _showSecret(
                                  context,
                                  controller.rotateKey(key),
                                ),
                              ),
                            if (keys && key.status != ApiKeyStatus.revoked)
                              (
                                l10n.keyRevoke,
                                Icons.block,
                                () => context.report(
                                  controller.revokeKey(key),
                                  l10n.keyRevoked,
                                ),
                              ),
                          ],
                        ),
                    ],
                  ],
                ),
              ),
            ),
          );
        },
      );

  /// Creates an account, or changes [account] when one is given.
  Future<void> _editAccount(
    BuildContext context,
    ServiceAccountsController controller, [
    ServiceAccountSummary? account,
  ]) async {
    final l10n = OrganizationLocalizations.of(context);
    final title = account == null ? l10n.accountCreate : l10n.accountEdit;
    final picked = await context.showLocalizedDialog<Picked>(
      builder: (dialogContext) => PickDialog(
        title: title,
        submitLabel: title,
        optionsLabel: l10n.permissionsLabel,
        options: PickDialog.permissionOptions,
        selected: [for (final p in account?.permissions ?? []) p.wireCode],
        textLabel: l10n.nameLabel,
        textKey: 'account-name',
        initialText: account?.name ?? '',
      ),
    );
    if (picked == null || !context.mounted) return;
    final permissions = PickDialog.permissionsOf(picked.ids);
    await context.report(
      account == null
          ? controller.createAccount(picked.text, permissions)
          : controller.updateAccount(account, picked.text, permissions),
      l10n.accountSaved,
    );
  }

  Future<void> _deleteAccount(
    BuildContext context,
    ServiceAccountsController controller,
    ServiceAccountSummary account,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    if (!await context.confirm(
          l10n.accountDelete,
          l10n.accountDeleteMessage(account.name),
        ) ||
        !context.mounted) {
      return;
    }
    await context.report(
      controller.deleteAccount(account),
      l10n.accountDeleted,
    );
  }

  /// Waits for a new key and shows its secret once, or what went wrong.
  static Future<void> _showSecret(
    BuildContext context,
    Future<ActionResult<CreatedApiKey>> action,
  ) async {
    final result = await action;
    if (!context.mounted) return;
    if (result is! ActionSucceeded<CreatedApiKey>) {
      showActionResult(context, result);
      return;
    }
    final l10n = OrganizationLocalizations.of(context);
    await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: l10n.keySecretTitle,
        message: l10n.keySecretMessage(result.value.secret),
        submitLabel: l10n.keySecretDone,
      ),
    );
  }
}
