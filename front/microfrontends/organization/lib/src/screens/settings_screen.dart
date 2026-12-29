import 'package:contracts/contracts.dart' show TenantSummary;
import 'package:go_router/go_router.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shell_core/shell_core.dart';
import 'package:ui/ui.dart';

import '../data/organization_repository.dart';
import '../l10n/generated/organization_localizations.dart';
import '../shared/constants/organization_paths.dart';
import 'settings_controller.dart';

/// Route `/organization/settings`: the name, identifier and region of the
/// organization, and its name change.
class SettingsScreen extends StatelessWidget {
  /// Settings screen backed by [repository].
  const SettingsScreen({super.key, required this.repository});

  /// Source of the organization.
  final OrganizationRepository repository;

  @override
  Widget build(BuildContext context) => ControllerBuilder<SettingsController>(
    key: ObjectKey(repository),
    create: (_) => SettingsController(repository)..start(),
    builder: (context, controller) {
      final l10n = OrganizationLocalizations.of(context);
      return AppPage(
        title: l10n.settingsTitle,
        onBack: () => context.go(OrganizationPaths.members),
        body: AsyncValueView<TenantSummary>(
          value: controller.tenant,
          errorMessage: l10n.loadError,
          onRetry: controller.start,
          data: (tenant) => ContentColumn(
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.md),
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      for (final (label, value) in [
                        (l10n.settingsName, tenant.name),
                        (l10n.settingsSlug, tenant.slug),
                        (l10n.settingsRegion, tenant.region),
                      ])
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text(label),
                          subtitle: Text(value),
                        ),
                      const SizedBox(height: AppSpacing.sm),
                      AppButton(
                        label: l10n.settingsRename,
                        variant: AppButtonVariant.secondary,
                        onPressed: controller.isBusy
                            ? null
                            : () => _rename(context, controller, tenant),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );

  Future<void> _rename(
    BuildContext context,
    SettingsController controller,
    TenantSummary tenant,
  ) async {
    final l10n = OrganizationLocalizations.of(context);
    final values = await context.showLocalizedDialog<List<String>>(
      builder: (dialogContext) => FieldsDialog(
        title: l10n.settingsRename,
        submitLabel: AppLocalizations.of(dialogContext).actionSave,
        fields: [
          DialogField(
            key: 'tenant-name',
            label: l10n.settingsName,
            initialValue: tenant.name,
          ),
        ],
      ),
    );
    if (values == null || !context.mounted) return;
    final result = await controller.rename(values.single);
    if (context.mounted) {
      showActionResult(context, result, success: l10n.settingsRenamed);
    }
  }
}
