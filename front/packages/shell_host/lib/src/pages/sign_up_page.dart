import 'package:auth/auth.dart';
import 'package:contracts/contracts.dart';
import 'package:go_router/go_router.dart';
import 'package:i18n/i18n.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ui/ui.dart';

import 'auth_page_frame.dart';
import 'auth_error_text.dart';

/// Sign-up against identity. Draws the state of a [SignUpFlow]: name, email
/// and password, then the emailed code, then a link back to [loginPath].
class SignUpPage extends StatefulWidget {
  /// Sign-up page over the public identity routes of [connection].
  const SignUpPage({
    super.key,
    required this.connection,
    required this.loginPath,
  });

  /// Connection whose client calls identity.
  final IdentityConnection connection;

  /// Sign-in page the flow returns to.
  final String loginPath;

  @override
  State<SignUpPage> createState() => _SignUpPageState();
}

class _SignUpPageState extends State<SignUpPage> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _code = TextEditingController();
  late final SignUpFlow _flow = SignUpFlow(widget.connection.apiClient);

  @override
  void dispose() {
    _flow.dispose();
    for (final controller in [_name, _email, _password, _code]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _resend(AppLocalizations l10n) async {
    if (!await _flow.resend() || !mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(l10n.signUpResent)));
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AuthPageFrame(
      title: l10n.signUpTitle,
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
                    key: const ValueKey('sign-up-name'),
                    controller: _name,
                    textInputAction: TextInputAction.next,
                    autofillHints: const [AutofillHints.name],
                    maxLength: IdentityLimits.displayNameMaxLength,
                    decoration: InputDecoration(
                      labelText: l10n.signInDisplayName,
                    ),
                  ),
                  TextField(
                    key: const ValueKey('sign-up-email'),
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    textInputAction: TextInputAction.next,
                    autofillHints: const [AutofillHints.email],
                    maxLength: IdentityLimits.emailMaxLength,
                    decoration: InputDecoration(labelText: l10n.signInEmail),
                  ),
                  TextField(
                    key: const ValueKey('sign-up-password'),
                    controller: _password,
                    obscureText: true,
                    autofillHints: const [AutofillHints.newPassword],
                    maxLength: IdentityLimits.passwordMaxLength,
                    decoration: InputDecoration(labelText: l10n.signInPassword),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  AppButton(
                    key: const ValueKey('sign-up-submit'),
                    label: l10n.signUpAction,
                    loading: _flow.busy,
                    onPressed: () => _flow.signUp(
                      email: _email.text.trim(),
                      password: _password.text,
                      displayName: _name.text.trim(),
                      locale: Localizations.localeOf(context).languageCode,
                    ),
                  ),
                ],
                AccountStep.code => [
                  Text(l10n.signUpCodeMessage(_flow.email)),
                  TextField(
                    key: const ValueKey('sign-up-code'),
                    controller: _code,
                    autofillHints: const [AutofillHints.oneTimeCode],
                    decoration: InputDecoration(labelText: l10n.mfaCode),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  AppButton(
                    key: const ValueKey('sign-up-confirm'),
                    label: l10n.mfaVerify,
                    loading: _flow.busy,
                    onPressed: () => _flow.confirm(_code.text.trim()),
                  ),
                  TextButton(
                    onPressed: _flow.busy ? null : () => _resend(l10n),
                    child: Text(l10n.signUpResend),
                  ),
                ],
                AccountStep.done => [
                  Text(
                    l10n.signUpDone,
                    key: const ValueKey('sign-up-done'),
                    textAlign: TextAlign.center,
                  ),
                ],
              },
              AuthErrorText(
                textKey: const ValueKey('sign-up-error'),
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
