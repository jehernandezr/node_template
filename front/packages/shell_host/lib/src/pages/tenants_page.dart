import 'package:auth/auth.dart';
import 'package:go_router/go_router.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import 'auth_error_text.dart';
import 'auth_page_frame.dart';

/// Companies of the signed-in user. Draws the state of a [TenantsFlow]: the
/// companies with the current one marked, a switch for the others, and the
/// code of an invitation to accept. A switch goes back to the start, which
/// now shows the new company.
class TenantsPage extends StatefulWidget {
  /// Companies page over the session of [connection].
  const TenantsPage({super.key, required this.connection});

  /// Connection whose session switches company.
  final IdentityConnection connection;

  @override
  State<TenantsPage> createState() => _TenantsPageState();
}

class _TenantsPageState extends State<TenantsPage> {
  final _code = TextEditingController();
  late final TenantsFlow _flow = TenantsFlow(widget.connection)
    ..addListener(_leaveWhenDone);

  @override
  void initState() {
    super.initState();
    _flow.load();
  }

  @override
  void dispose() {
    _flow.dispose();
    _code.dispose();
    super.dispose();
  }

  void _leaveWhenDone() {
    if (_flow.step == AccountStep.done && mounted) {
      GoRouter.of(context).go('/');
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AuthPageFrame(
      title: l10n.tenantsTitle,
      children: [
        const SizedBox(height: AppSpacing.lg),
        ListenableBuilder(
          listenable: _flow,
          builder: (context, _) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final tenant in _flow.tenants)
                ListTile(
                  key: ValueKey('tenant-${tenant.id}'),
                  title: Text(tenant.name),
                  subtitle: Text(tenant.slug),
                  trailing: tenant.id == _flow.currentTenantId
                      ? Text(l10n.tenantsCurrent)
                      : TextButton(
                          key: ValueKey('tenant-switch-${tenant.id}'),
                          onPressed: _flow.busy
                              ? null
                              : () => _flow.switchTo(tenant.id),
                          child: Text(l10n.tenantsSwitch),
                        ),
                ),
              const SizedBox(height: AppSpacing.lg),
              Text(
                l10n.tenantsInvitation,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              TextField(
                key: const ValueKey('tenants-invitation-code'),
                controller: _code,
                autofillHints: const [AutofillHints.oneTimeCode],
                decoration: InputDecoration(labelText: l10n.mfaCode),
              ),
              const SizedBox(height: AppSpacing.md),
              AppButton(
                key: const ValueKey('tenants-invitation-accept'),
                label: l10n.tenantsInvitationAccept,
                loading: _flow.busy,
                onPressed: () async {
                  if (await _flow.accept(_code.text.trim())) _code.clear();
                },
              ),
              AuthErrorText(
                textKey: const ValueKey('tenants-error'),
                code: _flow.errorCode,
              ),
              const SizedBox(height: AppSpacing.md),
              TextButton(
                onPressed: () => GoRouter.of(context).go('/'),
                child: Text(l10n.goHome),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
