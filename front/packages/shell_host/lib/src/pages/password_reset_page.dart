import 'package:auth/auth.dart';
import 'package:contracts/contracts.dart';
import 'package:go_router/go_router.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import 'auth_page_frame.dart';
import 'auth_error_text.dart';

/// Password reset against identity. Draws the state of a
/// [PasswordResetFlow]: the email, then the emailed code with the new
/// password, then a link back to [loginPath].
class PasswordResetPage extends StatefulWidget {
  /// Password reset page over the public identity routes of [connection].
  const PasswordResetPage({
    super.key,
    required this.connection,
    required this.loginPath,
  });

  /// Connection whose client calls identity.
  final IdentityConnection connection;

  /// Sign-in page the flow returns to.
  final String loginPath;

  @override
  State<PasswordResetPage> createState() => _PasswordResetPageState();
}

class _PasswordResetPageState extends State<PasswordResetPage> {
  final _email = TextEditingController();
  final _code = TextEditingController();
  final _password = TextEditingController();
  late final PasswordResetFlow _flow = PasswordResetFlow(
    widget.connection.apiClient,
  );

  @override
  void dispose() {
    _flow.dispose();
    for (final controller in [_email, _code, _password]) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AuthPageFrame(
      title: l10n.passwordResetTitle,
      children: [
        const SizedBox(height: AppSpacing.lg),
        ListenableBuilder(
          listenable: _flow,
          builder: (context, _) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ...switch (_flow.step) {
                AccountStep.form => [
                  TextField(
                    key: const ValueKey('password-reset-email'),
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.email],
                    maxLength: IdentityLimits.emailMaxLength,
                    decoration: InputDecoration(labelText: l10n.signInEmail),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  AppButton(
                    key: const ValueKey('password-reset-request'),
                    label: l10n.passwordResetAction,
                    loading: _flow.busy,
                    onPressed: () => _flow.request(_email.text.trim()),
                  ),
                ],
                AccountStep.code => [
                  Text(l10n.passwordResetCodeMessage),
                  TextField(
                    key: const ValueKey('password-reset-code'),
                    controller: _code,
                    autofillHints: const [AutofillHints.oneTimeCode],
                    decoration: InputDecoration(labelText: l10n.mfaCode),
                  ),
                  TextField(
                    key: const ValueKey('password-reset-password'),
                    controller: _password,
                    obscureText: true,
                    autofillHints: const [AutofillHints.newPassword],
                    maxLength: IdentityLimits.passwordMaxLength,
                    decoration: InputDecoration(
                      labelText: l10n.passwordResetNewPassword,
                    ),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  AppButton(
                    key: const ValueKey('password-reset-confirm'),
                    label: l10n.passwordResetConfirm,
                    loading: _flow.busy,
                    onPressed: () => _flow.confirm(
                      code: _code.text.trim(),
                      newPassword: _password.text,
                    ),
                  ),
                ],
                AccountStep.done => [
                  Text(
                    l10n.passwordResetDone,
                    key: const ValueKey('password-reset-done'),
                    textAlign: TextAlign.center,
                  ),
                ],
              },
              AuthErrorText(
                textKey: const ValueKey('password-reset-error'),
                code: _flow.errorCode,
              ),
              const SizedBox(height: AppSpacing.md),
              TextButton(
                onPressed: () => GoRouter.of(context).go(widget.loginPath),
                child: Text(l10n.backToSignIn),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
