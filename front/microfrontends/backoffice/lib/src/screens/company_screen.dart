import 'package:material_ui/material_ui.dart';

import '../data/company_console_repository.dart';
import '../l10n/generated/backoffice_localizations.dart';
import 'backoffice_page.dart';
import 'company_console_section.dart';

/// Page of one company in live mode: its console, without the plan, users and
/// audit the backoffice API does not publish yet.
class CompanyScreen extends StatelessWidget {
  /// Page of the company [tenantId] read from [repository].
  const CompanyScreen({
    super.key,
    required this.repository,
    required this.tenantId,
  });

  /// Data source of the console.
  final CompanyConsoleRepository repository;

  /// Id of the company shown.
  final String tenantId;

  @override
  Widget build(BuildContext context) => BackofficePage(
    title: BackofficeLocalizations.of(context).tenantDetailTitle,
    showSections: false,
    slivers: [
      SliverToBoxAdapter(
        child: CompanyConsoleSection(
          repository: repository,
          tenantId: tenantId,
        ),
      ),
    ],
  );
}
